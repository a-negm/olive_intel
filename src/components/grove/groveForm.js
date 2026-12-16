// Form state for the grove calculator: pure functions, tested in groveForm.test.js.
// Fields hold the text the visitor typed; derive() parses it, applies sourced defaults and
// overrides, and runs calculateGrove. Relative imports so node --test can load it.

import {
  calculateGrove, locationPrices, defaultMillYield, LOCATIONS, OLIVE_EXAMPLES, GRADES, LIMITS,
} from '../../data/grove.js';
import { formatDay } from '../../data/market.js';

export const DEMO_EXAMPLE_ID = 'gr-heraklion-irrigated-30y-2022';

// Assumption overrides: mill yield low/high and one price per grade (EUR per kg).
export const OVERRIDE_KEYS = ['millLow', 'millHigh', ...GRADES];

export const EMPTY_FORM = {
  location: '',
  trees: '',
  kgLow: '',
  kgHigh: '',
  exampleId: null,
  virgin: '0',
  lampante: '0',
  overrides: {},
  demo: false,
  shareCapped: null,
};

// ─── Actions ──────────────────────────────────────────────────────────────────

export function setField(state, key, value) {
  const next = { ...state, [key]: value, demo: false, shareCapped: null };
  if (key === 'kgLow' || key === 'kgHigh') next.exampleId = null;
  // Defaults change with the location, so earlier overrides would no longer mean the same thing.
  if (key === 'location' && value !== state.location) next.overrides = {};
  return next;
}

/** Virgin and lampante are set by the visitor; extra virgin is the rest, so the total is always 100. */
export function setShare(state, key, value) {
  const other = key === 'virgin' ? 'lampante' : 'virgin';
  const text = String(value).trim();
  if (text !== '' && !/^\d{1,3}$/.test(text)) return state; // ignore anything but whole numbers
  const max = 100 - shareNumber(state[other]);
  const n = text === '' ? 0 : Number(text);
  const capped = n > max;
  return {
    ...state,
    [key]: text === '' ? '' : String(capped ? max : n),
    demo: false,
    shareCapped: capped ? { key, max } : null,
  };
}

export function chooseExample(state, id) {
  const ex = OLIVE_EXAMPLES.find((e) => e.id === id);
  if (!ex) return state;
  return { ...state, kgLow: String(ex.kgPerTree), kgHigh: String(ex.kgPerTree), exampleId: id, demo: false, shareCapped: null };
}

export function setOverride(state, key, value) {
  return { ...state, overrides: { ...state.overrides, [key]: value }, demo: false, shareCapped: null };
}

export function resetOverride(state, key) {
  const overrides = { ...state.overrides };
  delete overrides[key];
  return { ...state, overrides, demo: false };
}

/** Resets the assumptions that have a sourced default. Required inputs (Bari mill yield) are kept. */
export function resetAllOverrides(state) {
  if (!hasMillDefault(state.location)) {
    const { millLow, millHigh } = state.overrides;
    const overrides = {};
    if (millLow !== undefined) overrides.millLow = millLow;
    if (millHigh !== undefined) overrides.millHigh = millHigh;
    return { ...state, overrides, demo: false };
  }
  return { ...state, overrides: {}, demo: false };
}

export function loadDemo() {
  const ex = OLIVE_EXAMPLES.find((e) => e.id === DEMO_EXAMPLE_ID);
  return {
    ...EMPTY_FORM,
    location: 'heraklion',
    trees: '100',
    kgLow: String(ex.kgPerTree),
    kgHigh: String(ex.kgPerTree),
    exampleId: DEMO_EXAMPLE_ID,
    demo: true,
  };
}

// ─── Parsing ──────────────────────────────────────────────────────────────────

function shareNumber(text) {
  return text === '' || text == null ? 0 : Number(text);
}

/** '' -> null (empty), a number, or NaN (not a number). Accepts a comma as decimal separator. */
export function parseNumber(text, { integer = false } = {}) {
  const t = String(text ?? '').trim();
  if (t === '') return null;
  const re = integer ? /^\d+$/ : /^\d+([.,]\d+)?$/;
  return re.test(t) ? Number(t.replace(',', '.')) : NaN;
}

const inLimits = (n, { min, max }) => Number.isFinite(n) && n >= min && n <= max;

export const MESSAGES = {
  trees: `Enter a whole number from ${LIMITS.trees.min} to ${LIMITS.trees.max.toLocaleString('en-GB')}.`,
  kg: `Enter a number from ${LIMITS.kgPerTree.min} to ${LIMITS.kgPerTree.max}.`,
  mill: `Enter a percentage from ${LIMITS.millYieldPct.min} to ${LIMITS.millYieldPct.max}.`,
  price: `Enter a price from €${LIMITS.priceEurPerKg.min} to €${LIMITS.priceEurPerKg.max} per kg.`,
  order: 'High must be at least the low value.',
  cleared: 'Enter a value, or reset to the source value.',
};

const COUNTRY_ADJECTIVE = { EL: 'Greek', ES: 'Spanish', IT: 'Italian' };

/** Examples from the chosen location's country first, otherwise in data order. */
export function sortedExamples(locationId, examples = OLIVE_EXAMPLES) {
  const country = LOCATIONS[locationId]?.country;
  if (!country) return examples;
  return [...examples.filter((e) => e.country === country), ...examples.filter((e) => e.country !== country)];
}

function hasMillDefault(locationId) {
  return defaultMillYield(locationId) !== null;
}

// ─── Derived view ─────────────────────────────────────────────────────────────

/**
 * Everything the interface shows, from the form state. `result` is null until every required
 * input is present and valid; `fieldErrors` only flags fields that hold something invalid.
 */
export function derive(state) {
  const errors = {};
  const loc = LOCATIONS[state.location] ?? null;

  const trees = parseNumber(state.trees, { integer: true });
  if (trees !== null && !inLimits(trees, LIMITS.trees)) errors.trees = MESSAGES.trees;

  const kgLow = parseNumber(state.kgLow);
  const kgHigh = parseNumber(state.kgHigh);
  if (kgLow !== null && !inLimits(kgLow, LIMITS.kgPerTree)) errors.kgLow = MESSAGES.kg;
  if (kgHigh !== null && !inLimits(kgHigh, LIMITS.kgPerTree)) errors.kgHigh = MESSAGES.kg;
  if (!errors.kgLow && !errors.kgHigh && kgLow !== null && kgHigh !== null && kgLow > kgHigh) errors.kgHigh = MESSAGES.order;

  // Mill yield: sourced default unless overridden; Bari has no default and needs the visitor's figure.
  const millDefault = loc ? defaultMillYield(state.location, state.exampleId) : null;
  // An override field the visitor cleared counts as missing, not as the default.
  const mill = {};
  for (const [key, end] of [['millLow', 'low'], ['millHigh', 'high']]) {
    const text = state.overrides[key];
    const typed = text === undefined ? null : parseNumber(text);
    const def = millDefault ? millDefault[end] : null;
    if (typed !== null && !inLimits(typed, LIMITS.millYieldPct)) errors[key] = MESSAGES.mill;
    else if (text === '' && def !== null) errors[key] = MESSAGES.cleared;
    const value = text === undefined ? def : typed;
    mill[end] = { value, default: def, changed: def !== null && text !== undefined && typed !== def };
  }
  if (!errors.millLow && !errors.millHigh && mill.low.value !== null && mill.high.value !== null && mill.low.value > mill.high.value) {
    errors.millHigh = MESSAGES.order;
  }

  // Prices: sourced (or country average) unless overridden.
  const sourced = loc ? locationPrices(state.location) : null;
  const prices = {};
  for (const g of GRADES) {
    if (!sourced) { prices[g] = null; continue; }
    const text = state.overrides[g];
    const typed = text === undefined ? null : parseNumber(text);
    if (typed !== null && !inLimits(typed, LIMITS.priceEurPerKg)) errors[g] = MESSAGES.price;
    else if (text === '') errors[g] = MESSAGES.cleared;
    const changed = text !== undefined && typed !== sourced[g].eurPerKg;
    prices[g] = { ...sourced[g], default: sourced[g].eurPerKg, eurPerKg: text === undefined ? sourced[g].eurPerKg : typed, changed };
  }

  const shares = {
    virgin: shareNumber(state.virgin),
    lampante: shareNumber(state.lampante),
  };
  shares.extraVirgin = 100 - shares.virgin - shares.lampante;

  const missing = [];
  if (!loc) missing.push('location');
  if (trees === null) missing.push('trees');
  if (kgLow === null || kgHigh === null) missing.push('olives per tree');
  if (loc && (mill.low.value === null || mill.high.value === null)) missing.push('mill yield');

  let result = null;
  if (!missing.length && !Object.keys(errors).length) {
    result = calculateGrove({
      trees,
      kgPerTree: { low: kgLow, high: kgHigh },
      millYieldPct: { low: mill.low.value, high: mill.high.value },
      shares,
      pricesEurPerKg: Object.fromEntries(GRADES.map((g) => [g, prices[g].eurPerKg])),
    }).result;
  }

  const example = OLIVE_EXAMPLES.find((e) => e.id === state.exampleId) ?? null;
  const exampleElsewhere = example && loc && !example.locations.includes(state.location)
    ? `Measured in ${example.place}, not in ${loc.label}.`
    : null;

  // Flag a trial whose oil share tops its country's examples, while that share is the one in use.
  let exampleOptimistic = null;
  if (example?.oilPct != null && !mill.low.changed && !mill.high.changed) {
    const peers = OLIVE_EXAMPLES.filter((e) => e.country === example.country && e.oilPct != null);
    const top = Math.max(...peers.map((e) => e.oilPct));
    if (peers.length > 1 && example.oilPct === top && peers.some((e) => e.oilPct < top)) {
      exampleOptimistic =
        `This trial's ${pctText(example.oilPct)} oil share is the highest of the ${COUNTRY_ADJECTIVE[example.country]} examples, ` +
        'so this estimate is on the optimistic side.';
    }
  }

  const changedCount =
    (mill.low.changed ? 1 : 0) + (mill.high.changed ? 1 : 0) + GRADES.filter((g) => prices[g]?.changed).length;

  return {
    location: loc,
    trees,
    kg: { low: kgLow, high: kgHigh },
    millDefault,
    millRequired: Boolean(loc) && millDefault === null,
    mill,
    prices,
    shares,
    errors,
    missing,
    result,
    example,
    exampleElsewhere,
    exampleOptimistic,
    changedCount,
  };
}

// ─── Formatting (display only; the calculation keeps full precision) ─────────

const sig2 = (x) => Number(x.toPrecision(2));
const num = (x) => x.toLocaleString('en-GB', { maximumFractionDigits: 6 });

/** "about 26 t" or "about 4.8 to 5.7 t". One value when both ends round the same. */
export function aboutWeight(lowKg, highKg) {
  const unit = highKg >= 1000 ? 't' : 'kg';
  const div = unit === 't' ? 1000 : 1;
  const a = num(sig2(lowKg / div));
  const b = num(sig2(highKg / div));
  return a === b ? `about ${a} ${unit}` : `about ${a} to ${b} ${unit}`;
}

export function aboutEur(low, high) {
  const a = num(sig2(low));
  const b = num(sig2(high));
  return a === b ? `about €${a}` : `about €${a} to €${b}`;
}

export const isRange = (low, high) => low !== high;

/** Sourced prices are shown as published (up to 4 decimals), never rounded to 2 significant figures. */
export function priceText(eurPerKg) {
  return `€${eurPerKg.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/kg`;
}

export function pctText(pct) {
  return `${pct.toLocaleString('en-GB', { maximumFractionDigits: 2 })}%`;
}

export function kgText(low, high) {
  return low === high ? `${num(low)} kg` : `${num(low)} to ${num(high)} kg`;
}

/** Short name of a source for link text. */
export function shortSource(src) {
  if (src.url.includes('worldolivecatalogue')) return 'IOC World Catalogue of Olive Varieties';
  return src.name.split(',')[0];
}

/** "23 to 29 Nov 2026" or "30 Nov to 6 Dec 2026". */
export function weekText(from, to) {
  const [d1, m1, y1] = formatDay(from).split(' ');
  const [, m2, y2] = formatDay(to).split(' ');
  if (y1 !== y2) return `${formatDay(from)} to ${formatDay(to)}`;
  return m1 === m2 ? `${d1} to ${formatDay(to)}` : `${d1} ${m1} to ${formatDay(to)}`;
}
