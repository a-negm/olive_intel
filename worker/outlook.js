// Outlook generation and caching for GET /api/outlook.
//
// Pure logic with injected dependencies (KV, Claude call, clock, waitUntil), so it can be tested
// with mocks. Claude only sees figures and signals from src/data/market.js; its output is validated
// in code (numbers must appear in the input, evidence must point at real data points, drivers must
// be causes rather than price moves, no relative time words) before it is stored.

import {
  IMF_PRICE, imfLatest, JAEN_WEEKLY, jaenLatest, PRODUCTION, production, CROP_YEARS,
  SIGNALS, pctChange, formatPct, formatMonth, formatDay, millionsText,
} from '../src/data/market.js';

export const MODEL = 'claude-haiku-5-5';
export const MODEL_LABEL = 'Claude Haiku 5.5';
// Bump on ANY change to SYSTEM_PROMPT or the schema: the cache key uses this version, not the text.
export const PROMPT_VERSION = 'outlook-v5';
export const RESPONSE_VERSION = 1;

const LOCK_TTL_SECONDS = 60;          // KV minimum expirationTtl
const COUNTER_TTL_SECONDS = 2 * 86400;
const MAX_ITEMS = 3;
const MAX_ITEM_CHARS = 240;
const MAX_SUMMARY_CHARS = 700;

// ─── Input built only from the data module ───────────────────────────────────

const usd = (v) => `$${Math.round(v).toLocaleString('en-US')}/t`;
const eur = (v) => `€${v.toFixed(2)}/kg`;
const mt = (kt) => `${millionsText(kt)}M t`;
const statusOf = (y) => CROP_YEARS.find((c) => c.id === y)?.status;
const weekText = (from, to) => {
  const [d1, mon1] = formatDay(from).split(' ');
  return `week of ${d1} ${mon1} to ${formatDay(to)}`;
};

function lastDayOfMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export function buildOutlookInput() {
  const imf = imfLatest();
  const peak = IMF_PRICE.series.reduce((a, b) => (b[1] > a[1] ? b : a));
  const j = jaenLatest();
  const weeks = JAEN_WEEKLY.weeks;
  const prevWeek = weeks[weeks.length - 2];
  const firstWeek = weeks[0];
  const imfSrc = { name: 'IMF via FRED', url: IMF_PRICE.source.url };
  const ecSrc = { name: 'European Commission', url: JAEN_WEEKLY.source.url };
  const iocSrc = { name: 'International Olive Council', url: PRODUCTION.source.url };
  const cur = PRODUCTION.currentYear;
  const prior = PRODUCTION.priorYear;

  const IMF_MEASURES =
    'IMF benchmark: international delivered price for extra virgin olive oil (less than 1% free fatty acid), ' +
    'ex-tanker U.K., monthly average, USD per tonne.';
  const JAEN_MEASURES =
    'Bulk price at origin in Jaén, Spain (European Commission weekly price), not retail or bottled. EUR per kg.';

  // kind: 'price' (evidence of direction, not a cause), 'supply', 'trade'
  const points = [
    { id: 'imf_price_latest', kind: 'price', label: 'IMF benchmark price', value: usd(imf.value), period: formatMonth(imf.month), status: 'published', measures: IMF_MEASURES, source: imfSrc },
    { id: 'imf_price_year_ago', kind: 'price', label: 'IMF benchmark price a year earlier', value: usd(imf.yearAgoValue), period: formatMonth(imf.yearAgoMonth), status: 'published', measures: IMF_MEASURES, source: imfSrc },
    { id: 'imf_price_yoy_change', kind: 'price', label: 'IMF benchmark price, change over the year', value: formatPct(imf.yoyPct), period: `${formatMonth(imf.yearAgoMonth)} to ${formatMonth(imf.month)}`, status: 'computed', measures: IMF_MEASURES, source: imfSrc },
    { id: 'imf_price_peak', kind: 'price', label: 'IMF benchmark price, highest month since 2018', value: usd(peak[1]), period: formatMonth(peak[0]), status: 'published', measures: IMF_MEASURES, source: imfSrc },
    { id: 'jaen_evoo_mid_october', kind: 'price', label: 'Jaén extra virgin price, mid-October', value: eur(firstWeek[2] / 100), period: weekText(firstWeek[0], firstWeek[1]), status: 'published', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_evoo_latest', kind: 'price', label: 'Jaén extra virgin price', value: eur(j.extraVirginEurPerKg), period: weekText(j.weekFrom, j.weekTo), status: 'published', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_evoo_prior_week', kind: 'price', label: 'Jaén extra virgin price, prior week', value: eur(prevWeek[2] / 100), period: weekText(prevWeek[0], prevWeek[1]), status: 'published', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_evoo_week_change', kind: 'price', label: 'Jaén extra virgin price, change on prior week', value: formatPct(j.extraVirginWowPct), period: weekText(j.weekFrom, j.weekTo), status: 'computed', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_evoo_since_october', kind: 'price', label: 'Jaén extra virgin price, change since mid-October', value: formatPct(pctChange(firstWeek[2], weeks[weeks.length - 1][2])), period: `week to ${formatDay(firstWeek[1])} vs week to ${formatDay(j.weekTo)}`, status: 'computed', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_lampante_latest', kind: 'price', label: 'Jaén lampante price', value: eur(j.lampanteEurPerKg), period: weekText(j.weekFrom, j.weekTo), status: 'published', measures: 'Bulk price at origin in Jaén for lampante (non-edible until refined) olive oil, EUR per kg.', source: ecSrc },
    { id: 'world_production_current', kind: 'supply', label: 'World olive oil production', value: mt(production('world', cur)), period: cur, status: statusOf(cur), measures: 'Thousand-tonne IOC balance, shown in million tonnes.', source: iocSrc },
    { id: 'world_production_prior', kind: 'supply', label: 'World olive oil production', value: mt(production('world', prior)), period: prior, status: statusOf(prior), measures: 'Thousand-tonne IOC balance, shown in million tonnes.', source: iocSrc },
  ];

  for (const key of PRODUCTION.chartCountries) {
    const label = PRODUCTION.countries[key].label;
    const a = production(key, prior);
    const b = production(key, cur);
    points.push(
      { id: `${key}_production_current`, kind: 'supply', label: `${label} olive oil production`, value: mt(b), period: cur, status: statusOf(cur), measures: 'IOC balance.', source: iocSrc },
      { id: `${key}_production_prior`, kind: 'supply', label: `${label} olive oil production`, value: mt(a), period: prior, status: statusOf(prior), measures: 'IOC balance.', source: iocSrc },
      { id: `${key}_production_change`, kind: 'supply', label: `${label} olive oil production, change`, value: formatPct(pctChange(a, b)), period: `${prior} to ${cur}`, status: 'computed', measures: 'IOC balance.', source: iocSrc },
    );
  }

  for (const s of SIGNALS) {
    points.push({
      id: `signal_${s.id.replace(/[^a-z0-9]+/gi, '_')}`,
      kind: /import|export|quota|tariff/i.test(s.text) ? 'trade' : 'supply',
      label: 'Market signal',
      value: s.text,
      period: formatDay(s.date),
      status: `reported event; editorial tag ${s.tag}`,
      measures: 'Dated event from a primary source.',
      source: { name: s.source.name, url: s.source.url },
    });
  }

  const dataAsOf = [j.weekTo, lastDayOfMonth(imf.month), ...SIGNALS.map((s) => s.date)].sort().pop();

  return {
    data_as_of: dataAsOf,
    notes: [
      'The IMF benchmark and the Jaén price measure different things: a delivered international benchmark versus a bulk price at origin. They can move in opposite directions.',
      `The latest IMF figure is for ${formatMonth(imf.month)}; the latest Jaén figure is for the ${weekText(j.weekFrom, j.weekTo)}. ` +
        `Compare them only over overlapping periods (for example IMF ${formatMonth(imf.month)} with Jaén mid-October), ` +
        'and mention the time gap whenever both appear. Do not say one has or has not followed the other.',
      'Published world production growth rates for 2026/27 differ by source, so no world growth percentage is given. Describe world production only as higher or lower.',
      'Crop years run October to September. Status words: final, provisional, estimate, forecast.',
    ],
    data_points: points,
  };
}

// ─── Prompt and schema ─────────────────────────────────────────────────────────

export const SYSTEM_PROMPT = `You write a short directional outlook for the olive oil market for Olive Intel, a public dashboard for producers and buyers.

You receive a JSON object with data points (each has an id, kind, label, value, period, status, what it measures and a source) and notes. Use only this data. Do not use outside knowledge, and do not invent events, causes, figures or dates.

Rules:
- Direction is your reading of where prices are more likely to move over the next few months: BEARISH, BULLISH or NEUTRAL. NEUTRAL and low confidence are valid answers when the data is mixed or thin.
- Key drivers are causes: supply, production, trade or stocks (data points of kind "supply" or "trade"). A price change is evidence of direction, not a driver: describe price moves in the summary, not as drivers.
- Key risks are things that could make the call wrong. Prefer causes over price moves.
- One idea per driver or risk: one subject and one claim. Do not join two separate claims with "and". Each is one plain-English sentence of at most 30 words.
- For changes, put the direction in words and the number without a sign, for example "down 32.6%" or "up 23.8%", never "down −32.6%". In "evidence", list the 1 to 3 ids of the data points that most directly support it.
- Give 1 to 3 key drivers and 1 to 3 key risks.
- Each conclusion must follow from its evidence. More production or more imports add supply; less adds scarcity. Keep crop years apart: do not present a 2025/26 fact as if it described 2026/27.
- The IMF benchmark (delivered, international, monthly) and the Jaén price (bulk at origin, weekly) measure different things and cover different periods. Compare them only over overlapping periods, mention the time gap whenever both appear, and never say one has or has not followed the other.
- The text is stored and read later, so never use relative time words such as "last week", "this week", "latest", "recently", "currently", "now" or "today". Write the period instead, for example "in the week to 6 Dec 2026" or "in Oct 2026".
- Order by importance for a price outlook. Drivers: world production first, then Spain, then others. Risks: first that the 2026/27 figures are forecasts and may be revised, then the production decline that removes the greatest volume in tonnes (state it without calling it the greatest), then others.
- Do not rank or compare countries. Never use the words "largest", "biggest", "highest", "most", "leading" or "top", except "highest" in a driver or risk that cites a data point whose label contains "highest". Never use them in the summary.
- Do not describe products, buyers, quality, price tiers or markets beyond what the input says.
- The summary is 2 or 3 plain sentences, at most 70 words. If it mentions both prices, explain them plainly: the Jaén figure is a bulk price at origin in Spain, the IMF figure is a delivered international benchmark, and they cover different periods (say which).
- Any number you write must be copied exactly as it appears in a value or period in the input (for example "+23.8%", "3.74M t", "€3.03/kg", "2026/27"). Do not round, convert or calculate new numbers. Prefer words over numbers when unsure.
- No price targets, no price levels for the future, and no instructions to buy, sell or hold.
- Mention status where it matters (for example that 2026/27 figures are forecasts).
- Do not use em dashes.`;

const isCauseId = (p) => p.kind !== 'price';

export function outlookSchema(input) {
  const allIds = input.data_points.map((p) => p.id);
  const causeIds = input.data_points.filter(isCauseId).map((p) => p.id);
  const item = (ids) => ({
    type: 'object',
    properties: {
      text: { type: 'string' },
      evidence: { type: 'array', items: { type: 'string', enum: ids } },
    },
    required: ['text', 'evidence'],
    additionalProperties: false,
  });
  return {
    type: 'object',
    properties: {
      direction: { type: 'string', enum: ['BEARISH', 'BULLISH', 'NEUTRAL'] },
      confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
      key_drivers: { type: 'array', items: item(causeIds) },  // drivers can only cite causes
      key_risks: { type: 'array', items: item(allIds) },
      summary: { type: 'string' },
    },
    required: ['direction', 'confidence', 'key_drivers', 'key_risks', 'summary'],
    additionalProperties: false,
  };
}

// ─── Validation ────────────────────────────────────────────────────────────────

const NUMBER_RE = /\d[\d,]*(?:\.\d+)?/g;

function canonicalNumbers(text) {
  return (String(text).match(NUMBER_RE) ?? []).map((t) => String(Number(t.replace(/,/g, ''))));
}

export function allowedNumbers(input) {
  // Source URLs and ids contain digits (document ids, hashes) that are not figures, so skip them.
  const text = JSON.stringify(input, (k, v) => (k === 'url' || k === 'id' ? undefined : v));
  return new Set(canonicalNumbers(text));
}

const ADVICE_RE = /\b(buy|sell|buying|selling now|price target|target price)\b/i;
const RELATIVE_TIME_RE = /\b(last week|this week|next week|last month|this month|this year|recently|currently|now|today|yesterday)\b/i;
const RANKING_RE = /\b(largest|biggest|highest|most|leading|top)\b/gi;

/** Returns a list of problems; empty means valid. */
export function validateOutlook(out, input) {
  const errors = [];
  if (!out || typeof out !== 'object') return ['not an object'];
  if (!['BEARISH', 'BULLISH', 'NEUTRAL'].includes(out.direction)) errors.push('bad direction');
  if (!['low', 'medium', 'high'].includes(out.confidence)) errors.push('bad confidence');
  if (typeof out.summary !== 'string' || !out.summary.trim()) errors.push('empty summary');
  else if (out.summary.length > MAX_SUMMARY_CHARS) errors.push('summary too long');

  const byId = new Map(input.data_points.map((p) => [p.id, p]));
  for (const field of ['key_drivers', 'key_risks']) {
    const list = out[field];
    if (!Array.isArray(list) || list.length < 1 || list.length > MAX_ITEMS) {
      errors.push(`${field}: need 1 to ${MAX_ITEMS} items`);
      continue;
    }
    list.forEach((it, i) => {
      if (typeof it?.text !== 'string' || !it.text.trim()) errors.push(`${field}[${i}]: empty text`);
      else if (it.text.length > MAX_ITEM_CHARS) errors.push(`${field}[${i}]: too long`);
      if (!Array.isArray(it?.evidence) || it.evidence.length === 0) {
        errors.push(`${field}[${i}]: no evidence`);
        return;
      }
      for (const id of it.evidence) {
        const p = byId.get(id);
        if (!p) errors.push(`${field}[${i}]: unknown data point "${id}"`);
        else if (field === 'key_drivers' && !isCauseId(p)) errors.push(`key_drivers[${i}]: price data point "${id}" is not a cause`);
      }
    });
  }

  // Ranking words: only "highest", and only in an item citing a data point that says "highest".
  const statesHighest = (ids) => (ids ?? []).some((id) => {
    const p = byId.get(id);
    return p && /\bhighest\b/i.test(`${p.label} ${p.value}`);
  });
  const rankingChecks = [
    { where: 'summary', text: out.summary, evidence: [] },
    ...(out.key_drivers ?? []).map((d, i) => ({ where: `key_drivers[${i}]`, text: d?.text, evidence: d?.evidence })),
    ...(out.key_risks ?? []).map((r, i) => ({ where: `key_risks[${i}]`, text: r?.text, evidence: r?.evidence })),
  ];
  for (const { where, text, evidence } of rankingChecks) {
    if (typeof text !== 'string') continue;
    for (const [word] of text.matchAll(RANKING_RE)) {
      if (word.toLowerCase() === 'highest' && statesHighest(evidence)) continue;
      errors.push(`${where}: ranking word "${word}"`);
    }
  }

  const allowed = allowedNumbers(input);
  const texts = [out.summary, ...(out.key_drivers ?? []).map((d) => d?.text), ...(out.key_risks ?? []).map((r) => r?.text)];
  for (const t of texts) {
    if (typeof t !== 'string') continue;
    for (const n of canonicalNumbers(t)) if (!allowed.has(n)) errors.push(`number not in input: ${n}`);
    if (ADVICE_RE.test(t)) errors.push('contains trading advice wording');
    const rel = t.match(RELATIVE_TIME_RE);
    if (rel) errors.push(`relative time word: "${rel[0]}"`);
  }
  return errors;
}

/** Light normalisation that does not change meaning: trims and replaces em dashes (UI copy rule). */
export function normaliseOutlook(out) {
  // Also drop a doubled sign after a direction word ("down −32.6%" -> "down 32.6%"); same meaning.
  const fix = (s) => s
    .replace(/\s*—\s*/g, ', ')
    .replace(/\b(down|fell|fall|falls|lower|decline[sd]?)\s+[−-](?=\d)/gi, '$1 ')
    .replace(/\b(up|rose|rise|rises|higher|increase[sd]?)\s+\+(?=\d)/gi, '$1 ')
    .trim();
  return {
    direction: out.direction,
    confidence: out.confidence,
    summary: fix(out.summary),
    // Keep at most 4 evidence links per item for readability (all were validated above).
    key_drivers: out.key_drivers.map((d) => ({ text: fix(d.text), evidence: [...new Set(d.evidence)].slice(0, 4) })),
    key_risks: out.key_risks.map((r) => ({ text: fix(r.text), evidence: [...new Set(r.evidence)].slice(0, 4) })),
  };
}

// ─── Cache keys ────────────────────────────────────────────────────────────────

export async function inputHash(input) {
  const bytes = new TextEncoder().encode(JSON.stringify({ input, PROMPT_VERSION, MODEL }));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

export const KEYS = {
  record: (h) => `outlook:record:${h}`,
  lastGood: 'outlook:last_good',
  lock: (h) => `outlook:lock:${h}`,
  cooldown: (h) => `outlook:cooldown:${h}`,
  calls: (day) => `claude:calls:${day}`,
};

// ─── Response shaping ──────────────────────────────────────────────────────────

function resolveEvidence(ids, input) {
  const byId = new Map(input.data_points.map((p) => [p.id, p]));
  return ids.filter((id) => byId.has(id)).map((id) => {
    const p = byId.get(id);
    return { id, label: p.label, value: p.value, period: p.period, source_name: p.source.name, source_url: p.source.url };
  });
}

// `generating` tells the panel to check again shortly (additive field, response version unchanged).
function toResponse(status, record, input, message = null, generating = false) {
  if (!record) {
    return { version: RESPONSE_VERSION, status: 'unavailable', outlook: null, generated_at: null, model: null, model_label: null, data_as_of: null, message, generating };
  }
  const evInput = record.input ?? input;
  const o = record.outlook;
  return {
    version: RESPONSE_VERSION,
    status,
    outlook: {
      direction: o.direction,
      confidence: o.confidence,
      summary: o.summary,
      key_drivers: o.key_drivers.map((d) => ({ text: d.text, evidence: resolveEvidence(d.evidence, evInput) })),
      key_risks: o.key_risks.map((r) => ({ text: r.text, evidence: resolveEvidence(r.evidence, evInput) })),
    },
    generated_at: record.generated_at,
    model: record.model,
    model_label: record.model_label,
    // Set only if a human edited Claude's wording; the panel then says "edited by ...".
    edited_by: record.edited_by ?? null,
    data_as_of: record.data_as_of,
    message,
    generating,
  };
}

const MSG_WRITING = 'A new outlook is being written. Check back shortly.';
const MSG_FAILED = 'A new outlook could not be written. Showing the last one available.';
const MSG_CAP = 'The daily limit for new outlooks has been reached. Showing the last one available.';
const MSG_AWAITING_REVIEW = 'Newer data is available. The outlook for it is awaiting review.';

// ─── Main flow ─────────────────────────────────────────────────────────────────

/**
 * deps: {
 *   kv: { get(key), put(key, value, opts), delete(key) },
 *   generate(input, schema) -> Promise<{ output, usage }>   (one Claude call, no retries)
 *   waitUntil(promise)  optional: keeps generation running if the visitor disconnects
 *   autoGenerate        false (default): a visit never calls Claude; only reviewed records are served
 *   now() -> Date, dailyCap, cooldownSeconds, log(event, details)
 * }
 */
export async function getOutlook(deps) {
  const {
    kv, generate, waitUntil, autoGenerate = false, now = () => new Date(), dailyCap = 20, cooldownSeconds = 900,
    log = () => {},
  } = deps;
  const input = buildOutlookInput();

  if (!kv) return toResponse('unavailable', null, input, 'The market outlook is not available right now.');

  const hash = await inputHash(input);
  const readJson = async (key) => {
    try {
      const raw = await kv.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      log('kv_read_failed', { key: key.split(':').slice(0, 2).join(':'), kind: err?.name });
      return null;
    }
  };
  // KV allows about one write per second per key; a failed best-effort write must not become a 500.
  const safe = async (what, fn) => {
    try { await fn(); return true; } catch (err) { log('kv_write_failed', { what, kind: err?.name }); return false; }
  };

  // 1. Cache hit for the current data, prompt version and model.
  const current = await readJson(KEYS.record(hash));
  if (current) return toResponse('ok', current, input);

  const fallback = async (message, generating = false) => {
    const last = await readJson(KEYS.lastGood);
    return last
      ? toResponse('stale', last, input, message, generating)
      : toResponse('unavailable', null, input, message, generating);
  };

  // 1b. Review mode: never call Claude from a visit. Serve the last good outlook as stale.
  if (!autoGenerate) return fallback(MSG_AWAITING_REVIEW);

  // 2. Someone else is generating, or a recent attempt failed: do not call again.
  if (await kv.get(KEYS.lock(hash))) return fallback(MSG_WRITING, true);
  if (await kv.get(KEYS.cooldown(hash))) return fallback(MSG_FAILED);

  // 3. Daily cap, counted before each call.
  const day = now().toISOString().slice(0, 10);
  const used = Number(await kv.get(KEYS.calls(day))) || 0;
  if (used >= dailyCap) {
    log('cap_reached', { day, used, dailyCap });
    return fallback(MSG_CAP);
  }

  // 4. Take the "generating" marker, then re-read it. KV writes are not immediately visible and
  //    missing keys can be cached, so a null re-read means "not visible yet" and we continue.
  //    Back off only if a different, non-null token is stored (another request won the race).
  const token = `${now().getTime()}-${Math.random().toString(36).slice(2)}`;
  if (!(await safe('lock_put', () => kv.put(KEYS.lock(hash), token, { expirationTtl: LOCK_TTL_SECONDS })))) {
    return fallback(MSG_WRITING, true);
  }
  const seen = await kv.get(KEYS.lock(hash));
  if (seen !== null && seen !== undefined && seen !== token) return fallback(MSG_WRITING, true);

  // Count the call before making it. If the count cannot be written, do not call (protects the budget).
  if (!(await safe('counter_put', () => kv.put(KEYS.calls(day), String(used + 1), { expirationTtl: COUNTER_TTL_SECONDS })))) {
    await safe('lock_delete', () => kv.delete(KEYS.lock(hash)));
    return fallback(MSG_FAILED);
  }

  const work = (async () => {
    try {
      const { output, usage } = await generate(input, outlookSchema(input));
      const problems = validateOutlook(output, input);
      if (problems.length) {
        log('invalid_output', { problems: problems.slice(0, 10), output: JSON.stringify(output).slice(0, 3000), usage });
        throw new Error('invalid_output');
      }
      const record = {
        outlook: normaliseOutlook(output),
        generated_at: now().toISOString(),
        model: MODEL,
        model_label: MODEL_LABEL,
        prompt_version: PROMPT_VERSION,
        data_as_of: input.data_as_of,
        input_hash: hash,
        input,
        usage: usage ?? null,
      };
      const json = JSON.stringify(record);
      // If storing fails, still return the outlook we just paid for.
      await safe('record_put', () => kv.put(KEYS.record(hash), json));
      await safe('last_good_put', () => kv.put(KEYS.lastGood, json));
      log('generated', { hash, usage });
      return toResponse('ok', record, input);
    } catch (err) {
      log('generation_failed', { kind: err?.name ?? 'Error', reason: String(err?.message ?? '').slice(0, 80) });
      await safe('cooldown_put', () => kv.put(KEYS.cooldown(hash), '1', { expirationTtl: Math.max(60, cooldownSeconds) }));
      return fallback(MSG_FAILED);
    } finally {
      await safe('lock_delete', () => kv.delete(KEYS.lock(hash)));
    }
  })();

  // Let generation finish and be stored even if the visitor disconnects.
  if (typeof waitUntil === 'function') waitUntil(work);
  return work;
}
