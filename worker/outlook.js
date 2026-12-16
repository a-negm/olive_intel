// Outlook generation and caching for GET /api/outlook.
//
// Pure logic with injected dependencies (KV, Claude call, clock), so it can be tested with mocks.
// Claude only sees figures and signals from src/data/market.js; its output is validated in code
// (numbers must appear in the input, evidence must point at real data points) before it is stored.

import {
  IMF_PRICE, imfLatest, JAEN_WEEKLY, jaenLatest, PRODUCTION, production, CROP_YEARS,
  SIGNALS, pctChange, formatPct, formatMonth, formatDay, millionsText,
} from '../src/data/market.js';

export const MODEL = 'claude-haiku-5-5';
export const MODEL_LABEL = 'Claude Haiku 5.5';
export const PROMPT_VERSION = 'outlook-v2';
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

  const points = [
    { id: 'imf_price_latest', label: 'IMF benchmark price', value: usd(imf.value), period: formatMonth(imf.month), status: 'published', measures: IMF_MEASURES, source: imfSrc },
    { id: 'imf_price_year_ago', label: 'IMF benchmark price a year earlier', value: usd(imf.yearAgoValue), period: formatMonth(imf.yearAgoMonth), status: 'published', measures: IMF_MEASURES, source: imfSrc },
    { id: 'imf_price_yoy_change', label: 'IMF benchmark price, change over the year', value: formatPct(imf.yoyPct), period: `${formatMonth(imf.yearAgoMonth)} to ${formatMonth(imf.month)}`, status: 'computed', measures: IMF_MEASURES, source: imfSrc },
    { id: 'imf_price_peak', label: 'IMF benchmark price, highest month since 2018', value: usd(peak[1]), period: formatMonth(peak[0]), status: 'published', measures: IMF_MEASURES, source: imfSrc },
    { id: 'jaen_evoo_latest', label: 'Jaén extra virgin price', value: eur(j.extraVirginEurPerKg), period: weekText(j.weekFrom, j.weekTo), status: 'published', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_evoo_prior_week', label: 'Jaén extra virgin price, prior week', value: eur(prevWeek[2] / 100), period: weekText(prevWeek[0], prevWeek[1]), status: 'published', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_evoo_week_change', label: 'Jaén extra virgin price, change on prior week', value: formatPct(j.extraVirginWowPct), period: weekText(j.weekFrom, j.weekTo), status: 'computed', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_evoo_since_october', label: 'Jaén extra virgin price, change since mid-October', value: formatPct(pctChange(firstWeek[2], weeks[weeks.length - 1][2])), period: `week to ${formatDay(firstWeek[1])} vs week to ${formatDay(j.weekTo)}`, status: 'computed', measures: JAEN_MEASURES, source: ecSrc },
    { id: 'jaen_lampante_latest', label: 'Jaén lampante price', value: eur(j.lampanteEurPerKg), period: weekText(j.weekFrom, j.weekTo), status: 'published', measures: 'Bulk price at origin in Jaén for lampante (non-edible until refined) olive oil, EUR per kg.', source: ecSrc },
    { id: 'world_production_current', label: 'World olive oil production', value: mt(production('world', cur)), period: cur, status: statusOf(cur), measures: 'Thousand-tonne IOC balance, shown in million tonnes.', source: iocSrc },
    { id: 'world_production_prior', label: 'World olive oil production', value: mt(production('world', prior)), period: prior, status: statusOf(prior), measures: 'Thousand-tonne IOC balance, shown in million tonnes.', source: iocSrc },
  ];

  for (const key of PRODUCTION.chartCountries) {
    const label = PRODUCTION.countries[key].label;
    const a = production(key, prior);
    const b = production(key, cur);
    points.push(
      { id: `${key}_production_current`, label: `${label} olive oil production`, value: mt(b), period: cur, status: statusOf(cur), measures: 'IOC balance.', source: iocSrc },
      { id: `${key}_production_prior`, label: `${label} olive oil production`, value: mt(a), period: prior, status: statusOf(prior), measures: 'IOC balance.', source: iocSrc },
      { id: `${key}_production_change`, label: `${label} olive oil production, change`, value: formatPct(pctChange(a, b)), period: `${prior} to ${cur}`, status: 'computed', measures: 'IOC balance.', source: iocSrc },
    );
  }

  for (const s of SIGNALS) {
    points.push({
      id: `signal_${s.id.replace(/[^a-z0-9]+/gi, '_')}`,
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
      'Published world production growth rates for 2026/27 differ by source, so no world growth percentage is given. Describe world production only as higher or lower.',
      'Crop years run October to September. Status words: final, provisional, estimate, forecast.',
    ],
    data_points: points,
  };
}

// ─── Prompt and schema ─────────────────────────────────────────────────────────

export const SYSTEM_PROMPT = `You write a short directional outlook for the olive oil market for Olive Intel, a public dashboard for producers and buyers.

You receive a JSON object with data points (each has an id, label, value, period, status, what it measures and a source) and notes. Use only this data. Do not use outside knowledge, and do not invent events, causes, figures or dates.

Rules:
- Direction is your reading of where prices are more likely to move over the next few months: BEARISH, BULLISH or NEUTRAL. NEUTRAL and low confidence are valid answers when the data is mixed or thin.
- The IMF benchmark price (delivered, international, monthly) and the Jaén price (bulk at origin, weekly) measure different things. If they point in different directions, say so and explain the difference. Do not pick one and ignore the other.
- Give 1 to 3 key drivers and 1 to 3 key risks. Each is one plain-English sentence of at most 30 words. In "evidence", list the 1 to 3 ids of the data points that most directly support it.
- Each conclusion must follow from its evidence. More production or more imports add supply; less adds scarcity. Keep crop years apart: do not present a 2025/26 fact as if it described 2026/27.
- The summary is 2 or 3 plain sentences, at most 70 words.
- Any number you write must be copied exactly as it appears in a value or period in the input (for example "+23.8%", "3.74M t", "€3.03/kg", "2026/27"). Do not round, convert or calculate new numbers. Prefer words over numbers when unsure.
- No price targets, no price levels for the future, and no instructions to buy, sell or hold.
- Mention status where it matters (for example that 2026/27 figures are forecasts).
- Do not use em dashes.`;

export function outlookSchema(ids) {
  const item = {
    type: 'object',
    properties: {
      text: { type: 'string' },
      evidence: { type: 'array', items: { type: 'string', enum: ids } },
    },
    required: ['text', 'evidence'],
    additionalProperties: false,
  };
  return {
    type: 'object',
    properties: {
      direction: { type: 'string', enum: ['BEARISH', 'BULLISH', 'NEUTRAL'] },
      confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
      key_drivers: { type: 'array', items: item },
      key_risks: { type: 'array', items: item },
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

/** Returns a list of problems; empty means valid. */
export function validateOutlook(out, input) {
  const errors = [];
  if (!out || typeof out !== 'object') return ['not an object'];
  if (!['BEARISH', 'BULLISH', 'NEUTRAL'].includes(out.direction)) errors.push('bad direction');
  if (!['low', 'medium', 'high'].includes(out.confidence)) errors.push('bad confidence');
  if (typeof out.summary !== 'string' || !out.summary.trim()) errors.push('empty summary');
  else if (out.summary.length > MAX_SUMMARY_CHARS) errors.push('summary too long');

  const ids = new Set(input.data_points.map((p) => p.id));
  for (const field of ['key_drivers', 'key_risks']) {
    const list = out[field];
    if (!Array.isArray(list) || list.length < 1 || list.length > MAX_ITEMS) {
      errors.push(`${field}: need 1 to ${MAX_ITEMS} items`);
      continue;
    }
    list.forEach((it, i) => {
      if (typeof it?.text !== 'string' || !it.text.trim()) errors.push(`${field}[${i}]: empty text`);
      else if (it.text.length > MAX_ITEM_CHARS) errors.push(`${field}[${i}]: too long`);
      if (!Array.isArray(it?.evidence) || it.evidence.length === 0) errors.push(`${field}[${i}]: no evidence`);
      else for (const id of it.evidence) if (!ids.has(id)) errors.push(`${field}[${i}]: unknown data point "${id}"`);
    });
  }

  const allowed = allowedNumbers(input);
  const texts = [out.summary, ...(out.key_drivers ?? []).map((d) => d?.text), ...(out.key_risks ?? []).map((r) => r?.text)];
  for (const t of texts) {
    if (typeof t !== 'string') continue;
    for (const n of canonicalNumbers(t)) if (!allowed.has(n)) errors.push(`number not in input: ${n}`);
    if (ADVICE_RE.test(t)) errors.push('contains trading advice wording');
  }
  return errors;
}

/** Light normalisation that does not change meaning: trims and replaces em dashes (UI copy rule). */
export function normaliseOutlook(out) {
  const fix = (s) => s.replace(/\s*—\s*/g, ', ').trim();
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

function toResponse(status, record, input, message = null) {
  if (!record) {
    return { version: RESPONSE_VERSION, status: 'unavailable', outlook: null, generated_at: null, model: null, model_label: null, data_as_of: null, message };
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
    data_as_of: record.data_as_of,
    message,
  };
}

// ─── Main flow ─────────────────────────────────────────────────────────────────

/**
 * deps: {
 *   kv: { get(key), put(key, value, opts), delete(key) },
 *   generate(input, schema) -> Promise<{ output, usage }>   (one Claude call, no retries)
 *   now() -> Date, dailyCap, cooldownSeconds, log(event, details)
 * }
 */
export async function getOutlook(deps) {
  const { kv, generate, now = () => new Date(), dailyCap = 20, cooldownSeconds = 900, log = () => {} } = deps;
  const input = buildOutlookInput();

  if (!kv) return toResponse('unavailable', null, input, 'The market outlook is not available right now.');

  const hash = await inputHash(input);
  const readJson = async (key) => {
    const raw = await kv.get(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  };

  // 1. Cache hit for the current data, prompt version and model.
  const current = await readJson(KEYS.record(hash));
  if (current) return toResponse('ok', current, input);

  const fallback = async (message) => {
    const last = await readJson(KEYS.lastGood);
    return last ? toResponse('stale', last, input, message) : toResponse('unavailable', null, input, message);
  };

  // 2. Someone else is generating, or a recent attempt failed: do not call again.
  if (await kv.get(KEYS.lock(hash))) return fallback('A new outlook is being written. Check back shortly.');
  if (await kv.get(KEYS.cooldown(hash))) return fallback('A new outlook could not be written. Showing the last one available.');

  // 3. Daily cap, counted before each call.
  const day = now().toISOString().slice(0, 10);
  const used = Number(await kv.get(KEYS.calls(day))) || 0;
  if (used >= dailyCap) {
    log('cap_reached', { day, used, dailyCap });
    return fallback('The daily limit for new outlooks has been reached. Showing the last one available.');
  }

  // 4. Take the "generating" marker. KV is eventually consistent, so re-read it and only proceed
  //    if our token is the one stored (last writer wins within a location).
  const token = `${now().getTime()}-${Math.random().toString(36).slice(2)}`;
  await kv.put(KEYS.lock(hash), token, { expirationTtl: LOCK_TTL_SECONDS });
  if ((await kv.get(KEYS.lock(hash))) !== token) return fallback('A new outlook is being written. Check back shortly.');

  await kv.put(KEYS.calls(day), String(used + 1), { expirationTtl: COUNTER_TTL_SECONDS });

  try {
    const ids = input.data_points.map((p) => p.id);
    const { output, usage } = await generate(input, outlookSchema(ids));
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
    await kv.put(KEYS.record(hash), json);
    await kv.put(KEYS.lastGood, json);
    log('generated', { hash, usage });
    return toResponse('ok', record, input);
  } catch (err) {
    log('generation_failed', { kind: err?.name ?? 'Error', reason: String(err?.message ?? '').slice(0, 80) });
    await kv.put(KEYS.cooldown(hash), '1', { expirationTtl: Math.max(60, cooldownSeconds) });
    return fallback('A new outlook could not be written. Showing the last one available.');
  } finally {
    await kv.delete(KEYS.lock(hash));
  }
}
