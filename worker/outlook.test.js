// Mocked tests for the outlook flow: no network, no real KV.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getOutlook, buildOutlookInput, validateOutlook, inputHash, KEYS, allowedNumbers,
} from './outlook.js';

// Most tests exercise generation, so they turn auto-generation on explicitly (production default is off).
const run = (opts) => getOutlook({ autoGenerate: true, ...opts });

// In-memory KV with async methods (like Workers KV) and TTL bookkeeping.
function memoryKV(initial = {}) {
  const store = new Map(Object.entries(initial));
  const puts = [];
  return {
    store, puts,
    async get(k) { await null; return store.has(k) ? store.get(k) : null; },
    async put(k, v, opts) { await null; puts.push([k, opts]); store.set(k, v); },
    async delete(k) { await null; store.delete(k); },
  };
}

const NOW = new Date('2026-12-16T10:00:00Z');
const DAY = '2026-12-16';

function goodOutput() {
  return {
    direction: 'BEARISH',
    confidence: 'medium',
    key_drivers: [
      { text: 'Spain production is forecast at 1.60M t in 2026/27, up +23.8% on 2025/26.', evidence: ['spain_production_current', 'spain_production_change'] },
    ],
    key_risks: [
      { text: 'The IMF benchmark is up +3.7% over the year, unlike the falling Jaén price.', evidence: ['imf_price_yoy_change', 'jaen_evoo_week_change'] },
    ],
    summary: 'Larger 2026/27 forecasts point to more supply. Jaén prices at origin are falling week to week while the delivered IMF benchmark is higher than a year ago.',
  };
}

function okGenerate(calls) {
  return async () => {
    calls.n += 1;
    return { output: goodOutput(), usage: { input_tokens: 2000, output_tokens: 500 } };
  };
}

test('input contains only data-module figures, with sources and periods', () => {
  const input = buildOutlookInput();
  assert.equal(input.data_as_of, '2026-12-06');
  for (const p of input.data_points) {
    assert.ok(p.id && p.value && p.period && p.status && p.source?.url, p.id);
  }
  const ids = input.data_points.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  // URL digits are not counted as allowed figures
  assert.ok(!allowedNumbers(input).has('6628'));
});

test('cache miss: generates once, stores record and last good, counts the call', async () => {
  const kv = memoryKV();
  const calls = { n: 0 };
  const res = await run({ kv, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'ok');
  assert.equal(calls.n, 1);
  assert.equal(res.model_label, 'Claude Haiku 5.5');
  assert.equal(res.data_as_of, '2026-12-06');
  assert.equal(res.outlook.key_drivers[0].evidence[0].source_name, 'International Olive Council');
  const hash = await inputHash(buildOutlookInput());
  assert.ok(kv.store.get(KEYS.record(hash)));
  assert.ok(kv.store.get(KEYS.lastGood));
  assert.equal(kv.store.get(KEYS.calls(DAY)), '1');
  assert.equal(kv.store.get(KEYS.lock(hash)), undefined, 'lock released');
});

test('cache hit: no Claude call', async () => {
  const kv = memoryKV();
  const calls = { n: 0 };
  await run({ kv, generate: okGenerate(calls), now: () => NOW });
  const res = await run({ kv, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'ok');
  assert.equal(calls.n, 1);
});

test('cap reached: no call; returns last good as stale, or unavailable', async () => {
  const calls = { n: 0 };
  const empty = memoryKV({ [KEYS.calls(DAY)]: '20' });
  const r1 = await run({ kv: empty, generate: okGenerate(calls), now: () => NOW, dailyCap: 20 });
  assert.equal(r1.status, 'unavailable');
  assert.equal(calls.n, 0);

  const last = { outlook: goodOutput(), generated_at: '2026-12-10T08:00:00Z', model: 'claude-haiku-5-5', model_label: 'Claude Haiku 5.5', data_as_of: '2026-11-29' };
  const withLast = memoryKV({ [KEYS.calls(DAY)]: '20', [KEYS.lastGood]: JSON.stringify(last) });
  const r2 = await run({ kv: withLast, generate: okGenerate(calls), now: () => NOW, dailyCap: 20 });
  assert.equal(r2.status, 'stale');
  assert.equal(r2.generated_at, '2026-12-10T08:00:00Z');
  assert.equal(calls.n, 0);
});

test('API failure: no retry, cooldown set, then no further calls', async () => {
  const kv = memoryKV();
  let n = 0;
  const failing = async () => { n += 1; const e = new Error('api_529'); e.name = 'GenerationError'; throw e; };
  const r1 = await run({ kv, generate: failing, now: () => NOW });
  assert.equal(r1.status, 'unavailable');
  assert.equal(n, 1);
  assert.doesNotMatch(JSON.stringify(r1), /api_529|Error/);
  const hash = await inputHash(buildOutlookInput());
  assert.ok(kv.store.get(KEYS.cooldown(hash)));
  const r2 = await run({ kv, generate: failing, now: () => NOW });
  assert.equal(r2.status, 'unavailable');
  assert.equal(n, 1, 'cooldown prevents another call');
});

test('invalid output is rejected and not stored', async () => {
  const kv = memoryKV();
  const bad = goodOutput();
  bad.key_drivers[0].text = 'Prices could fall to €2.50/kg by March.'; // invented numbers
  bad.key_risks[0].evidence = ['made_up_point'];
  const res = await run({ kv, generate: async () => ({ output: bad, usage: {} }), now: () => NOW });
  assert.equal(res.status, 'unavailable');
  const hash = await inputHash(buildOutlookInput());
  assert.equal(kv.store.get(KEYS.record(hash)), undefined);
});

test('validator: numbers must come from input; evidence must exist; no trading advice', () => {
  const input = buildOutlookInput();
  assert.deepEqual(validateOutlook(goodOutput(), input), []);
  const o = goodOutput();
  o.summary = 'Expect about 37% more supply; sell now.';
  const errs = validateOutlook(o, input);
  assert.ok(errs.some((e) => e.includes('number not in input: 37')), errs.join('; '));
  assert.ok(errs.some((e) => e.includes('trading advice')));
  const o2 = goodOutput();
  o2.key_risks = [];
  assert.ok(validateOutlook(o2, input).some((e) => e.includes('key_risks')));
  const o3 = goodOutput();
  o3.direction = 'UP';
  assert.ok(validateOutlook(o3, input).includes('bad direction'));
});

test('simultaneous requests: only one Claude call', async () => {
  const kv = memoryKV();
  const calls = { n: 0 };
  const slow = async () => {
    calls.n += 1;
    await new Promise((r) => setTimeout(r, 20));
    return { output: goodOutput(), usage: {} };
  };
  const results = await Promise.all([1, 2, 3, 4, 5].map(() => run({ kv, generate: slow, now: () => NOW })));
  assert.equal(calls.n, 1);
  assert.equal(results.filter((r) => r.status === 'ok').length, 1);
  assert.ok(results.every((r) => ['ok', 'unavailable', 'stale'].includes(r.status)));
  assert.equal(kv.store.get(KEYS.calls(DAY)), '1');
});

// KV that hides its own writes for a while (eventual consistency + cached missing keys):
// get() returns null for a key for the next `staleReads` reads after each put.
function staleNullKV(staleReads = 3) {
  const kv = memoryKV();
  const hidden = new Map();
  const baseGet = kv.get.bind(kv);
  const basePut = kv.put.bind(kv);
  kv.put = async (k, v, o) => { await basePut(k, v, o); hidden.set(k, staleReads); };
  kv.get = async (k) => {
    const left = hidden.get(k) ?? 0;
    if (left > 0) { hidden.set(k, left - 1); await null; return null; }
    return baseGet(k);
  };
  return kv;
}

test('stale null after lock write: still generates exactly once', async () => {
  const kv = staleNullKV(3);
  const calls = { n: 0 };
  const res = await run({ kv, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'ok');
  assert.equal(calls.n, 1);
});

test('another request holds the lock (different non-null token): back off, generating flag set', async () => {
  const kv = memoryKV();
  const hash = await inputHash(buildOutlookInput());
  const basePut = kv.put.bind(kv);
  // Simulate a competing writer overwriting our token right after we write it.
  kv.put = async (k, v, o) => { await basePut(k, k === KEYS.lock(hash) ? 'other-token' : v, o); };
  const calls = { n: 0 };
  const res = await run({ kv, generate: okGenerate(calls), now: () => NOW });
  assert.equal(calls.n, 0);
  assert.equal(res.status, 'unavailable');
  assert.equal(res.generating, true);
});

test('lock delete and cooldown write failures (KV 1 write/s) do not throw', async () => {
  const kv = memoryKV();
  const basePut = kv.put.bind(kv);
  kv.delete = async () => { throw new Error('KV PUT failed: 429 Too Many Requests'); };
  kv.put = async (k, v, o) => {
    if (k.startsWith('outlook:cooldown:')) throw new Error('KV PUT failed: 429 Too Many Requests');
    return basePut(k, v, o);
  };
  const events = [];
  const failing = async () => { const e = new Error('api_500'); e.name = 'GenerationError'; throw e; };
  const res = await run({ kv, generate: failing, now: () => NOW, log: (e) => events.push(e) });
  assert.equal(res.status, 'unavailable');
  assert.ok(events.includes('kv_write_failed'));
  assert.ok(events.includes('generation_failed'));
});

test('storing the outlook fails: the generated outlook is still returned', async () => {
  const kv = memoryKV();
  const basePut = kv.put.bind(kv);
  kv.put = async (k, v, o) => {
    if (k.startsWith('outlook:record:') || k === KEYS.lastGood) throw new Error('KV PUT failed');
    return basePut(k, v, o);
  };
  const calls = { n: 0 };
  const res = await run({ kv, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'ok');
  assert.equal(res.outlook.direction, 'BEARISH');
  assert.equal(calls.n, 1);
});

test('generation is handed to waitUntil', async () => {
  const kv = memoryKV();
  const handed = [];
  const calls = { n: 0 };
  const res = await run({ kv, generate: okGenerate(calls), now: () => NOW, waitUntil: (p) => handed.push(p) });
  assert.equal(handed.length, 1);
  assert.equal((await handed[0]).status, 'ok');
  assert.equal(res.status, 'ok');
});

test('validator: relative time words and price data as drivers are rejected', () => {
  const input = buildOutlookInput();
  const o = goodOutput();
  o.summary = 'Jaén prices fell last week and are currently weak.';
  const errs = validateOutlook(o, input);
  assert.ok(errs.some((e) => e.includes('"last week"')), errs.join('; '));
  const o2 = goodOutput();
  o2.key_drivers = [{ text: 'The Jaén price fell in the week to 6 Dec 2026.', evidence: ['jaen_evoo_week_change'] }];
  assert.ok(validateOutlook(o2, input).some((e) => e.includes('is not a cause')));
  // "known" and "nowhere" are not the word "now"
  const o3 = goodOutput();
  o3.summary = 'Supply is well known to be higher in 2026/27, and nowhere is that clearer than Spain.';
  assert.deepEqual(validateOutlook(o3, input).filter((e) => e.startsWith('relative')), []);
});

test('normalise: doubled signs after direction words are removed, meaning unchanged', async () => {
  const { normaliseOutlook } = await import('./outlook.js');
  const o = goodOutput();
  o.key_risks[0].text = 'Tunisia output is down −32.6% and Spain is up +23.8%.';
  assert.equal(normaliseOutlook(o).key_risks[0].text, 'Tunisia output is down 32.6% and Spain is up 23.8%.');
});

test('validator: ranking words rejected; "highest" only with a citing data point that says it', () => {
  const input = buildOutlookInput();
  const o = goodOutput();
  o.key_drivers[0].text = 'Spain has the largest increase among the leading producers.';
  const errs = validateOutlook(o, input);
  assert.ok(errs.some((e) => e.includes('"largest"')));
  assert.ok(errs.some((e) => e.includes('"leading"')));

  const ok = goodOutput();
  ok.key_risks = [{ text: 'The IMF benchmark stayed well below its highest month since 2018, in Jan 2024.', evidence: ['imf_price_peak'] }];
  assert.deepEqual(validateOutlook(ok, input).filter((e) => e.includes('ranking')), []);

  const notCited = goodOutput();
  notCited.key_risks = [{ text: 'Spain shows the highest growth.', evidence: ['spain_production_change'] }];
  assert.ok(validateOutlook(notCited, input).some((e) => e.includes('"highest"')));

  const inSummary = goodOutput();
  inSummary.summary = 'Supply is at its highest in years, and most figures are forecasts.';
  const se = validateOutlook(inSummary, input);
  assert.ok(se.some((e) => e.startsWith('summary') && e.includes('"highest"')));
  assert.ok(se.some((e) => e.startsWith('summary') && e.includes('"most"')));
});

test('edited_by is passed through so the panel can label human edits', async () => {
  const kv = memoryKV();
  const rec = { outlook: goodOutput(), generated_at: '2026-12-16T10:00:00Z', model: 'claude-haiku-5-5', model_label: 'Claude Haiku 5.5', data_as_of: '2026-12-06', edited_by: 'Ahmed' };
  kv.store.set(KEYS.record(await inputHash(buildOutlookInput())), JSON.stringify(rec));
  const res = await run({ kv, generate: async () => { throw new Error('should not call'); }, now: () => NOW });
  assert.equal(res.edited_by, 'Ahmed');
});

test('review mode (auto-generate off, the default): serves the matching record, no call', async () => {
  const kv = memoryKV();
  const rec = { outlook: goodOutput(), generated_at: '2026-12-16T10:49:40Z', model: 'claude-haiku-5-5', model_label: 'Claude Haiku 5.5', data_as_of: '2026-12-06' };
  kv.store.set(KEYS.record(await inputHash(buildOutlookInput())), JSON.stringify(rec));
  const calls = { n: 0 };
  const res = await getOutlook({ kv, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'ok');
  assert.equal(calls.n, 0);
});

test('review mode: no matching record serves last good as stale with an awaiting-review message', async () => {
  const last = { outlook: goodOutput(), generated_at: '2026-12-10T08:00:00Z', model: 'claude-haiku-5-5', model_label: 'Claude Haiku 5.5', data_as_of: '2026-11-29' };
  const kv = memoryKV({ [KEYS.lastGood]: JSON.stringify(last) });
  const calls = { n: 0 };
  const res = await getOutlook({ kv, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'stale');
  assert.equal(res.generated_at, '2026-12-10T08:00:00Z');
  assert.match(res.message, /Newer data is available\. The outlook for it is awaiting review\./);
  assert.equal(res.generating, false);
  assert.equal(calls.n, 0);
  assert.equal(kv.puts.length, 0, 'no KV writes in review mode');
});

test('review mode: nothing stored is unavailable, no call', async () => {
  const calls = { n: 0 };
  const res = await getOutlook({ kv: memoryKV(), generate: okGenerate(calls), now: () => NOW, autoGenerate: false });
  assert.equal(res.status, 'unavailable');
  assert.equal(calls.n, 0);
});

test('schema: driver evidence can only cite cause data points', async () => {
  const { outlookSchema } = await import('./outlook.js');
  const input = buildOutlookInput();
  const s = outlookSchema(input);
  const driverIds = s.properties.key_drivers.items.properties.evidence.items.enum;
  assert.ok(!driverIds.some((id) => id.startsWith('imf_') || id.startsWith('jaen_')));
  assert.ok(driverIds.includes('spain_production_change'));
  assert.ok(s.properties.key_risks.items.properties.evidence.items.enum.includes('imf_price_yoy_change'));
});

test('no KV binding: unavailable, no call', async () => {
  const calls = { n: 0 };
  const res = await run({ kv: undefined, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'unavailable');
  assert.equal(calls.n, 0);
});
