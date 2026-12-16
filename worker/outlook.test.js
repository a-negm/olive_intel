// Mocked tests for the outlook flow: no network, no real KV.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getOutlook, buildOutlookInput, validateOutlook, inputHash, KEYS, allowedNumbers,
} from './outlook.js';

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
  const res = await getOutlook({ kv, generate: okGenerate(calls), now: () => NOW });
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
  await getOutlook({ kv, generate: okGenerate(calls), now: () => NOW });
  const res = await getOutlook({ kv, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'ok');
  assert.equal(calls.n, 1);
});

test('cap reached: no call; returns last good as stale, or unavailable', async () => {
  const calls = { n: 0 };
  const empty = memoryKV({ [KEYS.calls(DAY)]: '20' });
  const r1 = await getOutlook({ kv: empty, generate: okGenerate(calls), now: () => NOW, dailyCap: 20 });
  assert.equal(r1.status, 'unavailable');
  assert.equal(calls.n, 0);

  const last = { outlook: goodOutput(), generated_at: '2026-12-10T08:00:00Z', model: 'claude-haiku-5-5', model_label: 'Claude Haiku 5.5', data_as_of: '2026-11-29' };
  const withLast = memoryKV({ [KEYS.calls(DAY)]: '20', [KEYS.lastGood]: JSON.stringify(last) });
  const r2 = await getOutlook({ kv: withLast, generate: okGenerate(calls), now: () => NOW, dailyCap: 20 });
  assert.equal(r2.status, 'stale');
  assert.equal(r2.generated_at, '2026-12-10T08:00:00Z');
  assert.equal(calls.n, 0);
});

test('API failure: no retry, cooldown set, then no further calls', async () => {
  const kv = memoryKV();
  let n = 0;
  const failing = async () => { n += 1; const e = new Error('api_529'); e.name = 'GenerationError'; throw e; };
  const r1 = await getOutlook({ kv, generate: failing, now: () => NOW });
  assert.equal(r1.status, 'unavailable');
  assert.equal(n, 1);
  assert.doesNotMatch(JSON.stringify(r1), /api_529|Error/);
  const hash = await inputHash(buildOutlookInput());
  assert.ok(kv.store.get(KEYS.cooldown(hash)));
  const r2 = await getOutlook({ kv, generate: failing, now: () => NOW });
  assert.equal(r2.status, 'unavailable');
  assert.equal(n, 1, 'cooldown prevents another call');
});

test('invalid output is rejected and not stored', async () => {
  const kv = memoryKV();
  const bad = goodOutput();
  bad.key_drivers[0].text = 'Prices could fall to €2.50/kg by March.'; // invented numbers
  bad.key_risks[0].evidence = ['made_up_point'];
  const res = await getOutlook({ kv, generate: async () => ({ output: bad, usage: {} }), now: () => NOW });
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
  const results = await Promise.all([1, 2, 3, 4, 5].map(() => getOutlook({ kv, generate: slow, now: () => NOW })));
  assert.equal(calls.n, 1);
  assert.equal(results.filter((r) => r.status === 'ok').length, 1);
  assert.ok(results.every((r) => ['ok', 'unavailable', 'stale'].includes(r.status)));
  assert.equal(kv.store.get(KEYS.calls(DAY)), '1');
});

test('no KV binding: unavailable, no call', async () => {
  const calls = { n: 0 };
  const res = await getOutlook({ kv: undefined, generate: okGenerate(calls), now: () => NOW });
  assert.equal(res.status, 'unavailable');
  assert.equal(calls.n, 0);
});
