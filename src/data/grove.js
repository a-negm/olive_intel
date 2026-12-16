// Assumptions and calculation for the grove calculator.
//
// Rules (same as market.js):
// - Every value carries its unit, source URL and as-of date. Values are copied as published.
// - Never estimate. Where nothing can be sourced, the value is a visitor input with no claimed source.
// - Olives per tree has no default: the visitor enters a low and high figure. Sourced examples are
//   offered beside the field.
// - The result is the gross value of the oil at bulk prices at origin, before harvest, milling and
//   other costs. Not imported by the outlook, so it cannot change the outlook hash.

import { JAEN_WEEKLY } from './market.js';

// ─── Sources ──────────────────────────────────────────────────────────────────

// url: the readable DG AGRI price page. dataUrl: the data feed the values were read from (JSON).
const EC_PAGE = 'https://agriculture.ec.europa.eu/data-and-analysis/markets/price-data/price-monitoring-sector/olive-oil_en';
const EC_FEED = 'https://api.tech.ec.europa.eu/agrifood/api/oliveOil/prices?beginDate=02%2F11%2F2026&endDate=13%2F12%2F2026&memberStateCodes=';

export const GROVE_SOURCES = {
  ecPricesES: {
    name: 'European Commission, DG AGRI, weekly olive oil prices, Spain',
    url: EC_PAGE,
    dataUrl: `${EC_FEED}ES`,
    asOf: '2026-12-16', // date read; no week after 30 Nov to 6 Dec 2026 was published
  },
  ecPricesIT: {
    name: 'European Commission, DG AGRI, weekly olive oil prices, Italy',
    url: EC_PAGE,
    dataUrl: `${EC_FEED}IT`,
    asOf: '2026-12-16',
  },
  ecPricesEL: {
    name: 'European Commission, DG AGRI, weekly olive oil prices, Greece',
    url: EC_PAGE,
    dataUrl: `${EC_FEED}EL`,
    asOf: '2026-12-16',
  },
  juntaAforo: {
    name: 'Junta de Andalucía, "Aforo de producción del olivar en Andalucía, campaña 2026-2027"',
    url: 'https://www.juntadeandalucia.es/sites/default/files/inline-files/2026/09/Estimacion_ACEITE_MESA_2026_27.pdf',
    asOf: '2026-09-29', // presented in Jaén on this date (cover page)
  },
  iocFruitYield: {
    name: 'International Olive Council, World Catalogue of Olive Varieties, "Fruit yield"',
    url: 'https://worldolivecatalogue.internationaloliveoil.org/en/document/module-2-variability/fruit-yield',
    asOf: '2026-12-16',
    asOfNote: 'Date read. The page carries no date of its own; the site footer reads "© International Olive Council, 2025".',
  },
  plants2026: {
    name: 'Plants 15(9):1294, "Summer Stress Mitigation in Rainfed Olive Trees Across Multiple Sites"',
    url: 'https://www.mdpi.com/2223-7747/15/9/1294',
    asOf: '2026-04-22', // publication date; the paper does not state the trial year
  },
  horticulturae2025b: {
    name: 'Horticulturae 11(6):579, "Efficacy Evaluation of Different Mineral Clay Particles ... \'Koroneiki\' ... Under Rainfed and Irrigated Conditions in Southern Greece"',
    url: 'https://www.mdpi.com/2311-7524/11/6/579',
    asOf: '2025-05-24',
  },
  horticulturae2025a: {
    name: 'Horticulturae 11(4):341, "The Effects of Different Mineral Clay Particles on Olive Yield and Olive Oil Quality of Two Cultivars Under Rainfed or Irrigated Conditions"',
    url: 'https://www.mdpi.com/2311-7524/11/4/341',
    asOf: '2025-03-21',
  },
};

// ─── Bulk prices at origin (European Commission, EUR per 100 kg) ─────────────

export const GRADES = ['extraVirgin', 'virgin', 'lampante'];
export const GRADE_LABELS = {
  extraVirgin: 'Extra virgin',
  virgin: 'Virgin',
  lampante: 'Lampante',
};
export const PRICE_UNIT = 'EUR per 100 kg';

// Jaén extra virgin and lampante come from market.js so both modules always show the same week.
const jaen = JAEN_WEEKLY.weeks[JAEN_WEEKLY.weeks.length - 1];

// Each price: [week from, week to, EUR per 100 kg]. A missing grade means the market reported none.
export const COUNTRY_AVERAGES = {
  ES: {
    label: 'Spain average',
    source: GROVE_SOURCES.ecPricesES,
    prices: {
      extraVirgin: ['2026-11-30', '2026-12-06', 311.29],
      virgin: ['2026-11-30', '2026-12-06', 288.42],
      lampante: ['2026-11-30', '2026-12-06', 272.40],
    },
  },
  IT: {
    label: 'Italy average',
    source: GROVE_SOURCES.ecPricesIT,
    prices: {
      extraVirgin: ['2026-11-30', '2026-12-06', 439],
      virgin: ['2026-11-30', '2026-12-06', 280],
      lampante: ['2026-11-30', '2026-12-06', 238],
    },
  },
  EL: {
    label: 'Greece average',
    source: GROVE_SOURCES.ecPricesEL,
    prices: {
      extraVirgin: ['2026-11-23', '2026-11-29', 311.22],
      virgin: ['2026-11-16', '2026-11-22', 210],
      lampante: ['2026-11-09', '2026-11-15', 190],
    },
    // The Greek virgin and lampante averages equal the Chania prices: no other Greek market reported them.
    notes: {
      virgin: 'Thin data: Chania is the only Greek market reporting virgin, and it fell from 280 to 210 in one week.',
      lampante: 'Chania is the only Greek market reporting lampante.',
    },
  },
};

export const MARKETS = {
  jaen: {
    label: 'Jaén', code: 'ES616', country: 'ES', source: GROVE_SOURCES.ecPricesES,
    prices: {
      extraVirgin: [jaen[0], jaen[1], jaen[2]],
      virgin: ['2026-11-30', '2026-12-06', 285],
      lampante: [jaen[0], jaen[1], jaen[3]],
    },
  },
  cordoba: {
    label: 'Córdoba', code: 'ES613', country: 'ES', source: GROVE_SOURCES.ecPricesES,
    prices: {
      extraVirgin: ['2026-11-30', '2026-12-06', 322],
      virgin: ['2026-11-30', '2026-12-06', 297],
      lampante: ['2026-11-30', '2026-12-06', 280],
    },
  },
  sevilla: {
    label: 'Sevilla', code: 'ES618', country: 'ES', source: GROVE_SOURCES.ecPricesES,
    prices: {
      extraVirgin: ['2026-11-30', '2026-12-06', 305],
      virgin: ['2026-11-30', '2026-12-06', 284],
      lampante: ['2026-11-30', '2026-12-06', 267],
    },
  },
  malaga: {
    label: 'Málaga', code: 'ES617', country: 'ES', source: GROVE_SOURCES.ecPricesES,
    prices: {
      extraVirgin: ['2026-11-30', '2026-12-06', 308],
      lampante: ['2026-11-30', '2026-12-06', 288],
    },
  },
  granada: {
    label: 'Granada', code: 'ES614', country: 'ES', source: GROVE_SOURCES.ecPricesES,
    prices: {
      virgin: ['2026-11-30', '2026-12-06', 285],
    },
  },
  bari: {
    label: 'Bari', code: 'ITF42', country: 'IT', source: GROVE_SOURCES.ecPricesIT,
    prices: {
      extraVirgin: ['2026-11-30', '2026-12-06', 385],
    },
  },
  messinia: {
    label: 'Messinia', code: 'GR255', country: 'EL', source: GROVE_SOURCES.ecPricesEL,
    prices: {
      extraVirgin: ['2026-11-23', '2026-11-29', 300],
    },
  },
  heraklion: {
    label: 'Heraklion', code: 'GR431', country: 'EL', source: GROVE_SOURCES.ecPricesEL,
    prices: {
      extraVirgin: ['2026-11-23', '2026-11-29', 322.50],
    },
  },
  chania: {
    label: 'Chania', code: 'GR434', country: 'EL', source: GROVE_SOURCES.ecPricesEL,
    prices: {
      extraVirgin: ['2026-11-16', '2026-11-22', 315],
      virgin: ['2026-11-16', '2026-11-22', 210],
      lampante: ['2026-11-09', '2026-11-15', 190],
    },
    notes: {
      virgin: 'Thin data: fell from 280 to 210 in one week.',
    },
  },
};

// ─── Mill yield (oil actually extracted, % of olive weight) ──────────────────

// Greek trial oil %: measured with a small lab mill (crushed, malaxed paste centrifuged), not a
// commercial mill. Used as a range when the visitor types their own kg per tree.
export const LAB_MILL_RANGE = {
  low: 13.46, // OLIVE_EXAMPLES gr-lakonia-rainfed-30y-2021
  high: 25.5, // OLIVE_EXAMPLES gr-heraklion-irrigated-30y-2022
  label: 'Small lab mill, not a commercial mill',
  sources: [GROVE_SOURCES.horticulturae2025b, GROVE_SOURCES.horticulturae2025a],
};

// kind 'forecast': the province's own 2026/27 forecast, a single value.
// kind 'labMill': a trial example's own oil %, or LAB_MILL_RANGE for the visitor's own kg.
// kind 'input': no sourced figure; the visitor enters it.
const forecast = (pct, page) => ({
  kind: 'forecast', pct, label: `2026/27 forecast for the province (p. ${page})`, source: GROVE_SOURCES.juntaAforo,
});

// ─── Locations ────────────────────────────────────────────────────────────────

export const LOCATIONS = {
  jaen:      { label: 'Jaén, Andalusia',      country: 'ES', market: 'jaen',      millYield: forecast(19.9, 17) },
  cordoba:   { label: 'Córdoba, Andalusia',   country: 'ES', market: 'cordoba',   millYield: forecast(17.1, 18) },
  sevilla:   { label: 'Sevilla, Andalusia',   country: 'ES', market: 'sevilla',   millYield: forecast(15.8, 19) },
  granada:   { label: 'Granada, Andalusia',   country: 'ES', market: 'granada',   millYield: forecast(20.6, 20) },
  malaga:    { label: 'Málaga, Andalusia',    country: 'ES', market: 'malaga',    millYield: forecast(18, 21) },
  bari:      { label: 'Bari, Apulia',         country: 'IT', market: 'bari',      millYield: { kind: 'input' } },
  messinia:  { label: 'Messinia, Greece',     country: 'EL', market: 'messinia',  millYield: { kind: 'labMill' } },
  lakonia:   { label: 'Lakonia, Greece',      country: 'EL', market: null,        millYield: { kind: 'labMill' } },
  heraklion: { label: 'Heraklion, Crete',     country: 'EL', market: 'heraklion', millYield: { kind: 'labMill' } },
  chania:    { label: 'Chania, Crete',        country: 'EL', market: 'chania',    millYield: { kind: 'labMill' } },
};

// ─── Olives per tree: sourced examples (no defaults) ─────────────────────────
// trees, irrigation, period: null when the source does not say.
// locations: calculator locations inside the place where the trees were measured.
// oilPct: the trial's own oil % (lab mill), only where measured with the same trees.

const ANDALUSIA = ['jaen', 'cordoba', 'sevilla', 'granada', 'malaga'];

const IOC_TABLE_NOTE =
  'Average of years 7 to 10. The page gives no planting density or irrigation, and does not say whether years count from planting.';

export const OLIVE_EXAMPLES = [
  {
    id: 'gr-lakonia-rainfed-30y', variety: 'Koroneiki', country: 'EL', place: 'Glikovrisi, Lakonia, Greece',
    irrigation: 'rainfed', treeAge: '30 years', trees: 5, period: null, locations: ['lakonia'],
    kgPerTree: 19.16, oilPct: 18.11,
    note: 'Untreated control trees, chosen for even size and fruit load. Table 1, site 1.',
    source: GROVE_SOURCES.plants2026,
  },
  {
    id: 'gr-achaia-rainfed-15y', variety: 'Koroneiki', country: 'EL', place: 'Kagkadi, Achaia, Greece',
    irrigation: 'rainfed', treeAge: '15 years', trees: 3, period: null, locations: [],
    kgPerTree: 68.0, oilPct: 14.4,
    note: 'Untreated control trees, chosen for even size and fruit load. Table 1, site 2.',
    source: GROVE_SOURCES.plants2026,
  },
  {
    id: 'gr-lakonia-rainfed-30y-2021', variety: 'Koroneiki', country: 'EL', place: 'Petrina, Lakonia, Greece',
    irrigation: 'rainfed', treeAge: '30 years', trees: 4, period: '2021 season', locations: ['lakonia'],
    kgPerTree: 21.3, oilPct: 13.46,
    note: 'Untreated control trees, 7 m × 7 m spacing. Table 1.',
    source: GROVE_SOURCES.horticulturae2025b,
  },
  {
    id: 'gr-lakonia-irrigated-30y-2021', variety: 'Koroneiki', country: 'EL', place: 'Petrina, Lakonia, Greece',
    irrigation: 'irrigated', treeAge: '30 years', trees: 4, period: '2021 season', locations: ['lakonia'],
    kgPerTree: 40.4, oilPct: 17.75,
    note: 'Untreated control trees, 7 m × 7 m spacing. Table 1.',
    source: GROVE_SOURCES.horticulturae2025b,
  },
  {
    id: 'gr-heraklion-irrigated-30y-2022', variety: 'Koroneiki', country: 'EL', place: 'Kato Kastelliana, Heraklion, Crete',
    irrigation: 'drip-irrigated', treeAge: '30 years', trees: 4, period: 'harvest of 19 Nov 2022', locations: ['heraklion'],
    kgPerTree: 36.1, oilPct: 25.5,
    note: 'Untreated control trees. Table 1.',
    source: GROVE_SOURCES.horticulturae2025a,
  },
  ...[
    ['Arbequina', 27.1], ['Picual', 19.9], ['Manzanilla', 21.1],
  ].map(([variety, kg]) => ({
    id: `ioc-catalonia-${variety.toLowerCase()}`, variety, country: 'ES', place: 'Catalonia, Spain',
    irrigation: null, treeAge: 'years 7 to 10', trees: null, period: 'recorded 1991 to 2001', locations: [],
    kgPerTree: kg, oilPct: null,
    note: `${IOC_TABLE_NOTE} Table 2, from Tous et al. (2005).`,
    source: GROVE_SOURCES.iocFruitYield,
  })),
  ...[
    ['Leccino', 34.2], ['Frantoio', 25.3], ['Coratina', 13.1], ['Manzanilla', 26.1],
  ].map(([variety, kg]) => ({
    id: `ioc-andalusia-${variety.toLowerCase()}`, variety, country: 'ES', place: 'Andalusia, Spain',
    irrigation: null, treeAge: 'years 7 to 10', trees: null, period: 'recorded 1991 to 2001', locations: ANDALUSIA,
    kgPerTree: kg, oilPct: null,
    note: `${IOC_TABLE_NOTE} Table 3, from del Río et al. (2005).`,
    source: GROVE_SOURCES.iocFruitYield,
  })),
];

export const VARIETIES = ['Koroneiki', 'Picual', 'Arbequina', 'Manzanilla', 'Frantoio', 'Leccino', 'Coratina'];

// ─── Defaults the visitor starts from ────────────────────────────────────────

// A starting point, not a typical split.
export const DEFAULT_SHARES = { extraVirgin: 100, virgin: 0, lampante: 0 };

export const LIMITS = {
  trees: { min: 1, max: 100000 },
  kgPerTree: { min: 0.1, max: 300 },
  millYieldPct: { min: 1, max: 40 },
  priceEurPerKg: { min: 0.01, max: 50 },
};

// ─── Lookups ──────────────────────────────────────────────────────────────────

/**
 * Bulk prices for a location, one per grade, in EUR per kg. A grade the local market does not
 * report falls back to the country average, with `countryAverage: true` and the average's own week.
 * Never mixes countries.
 */
export function locationPrices(locationId) {
  const loc = LOCATIONS[locationId];
  if (!loc) return null;
  const market = loc.market ? MARKETS[loc.market] : null;
  const avg = COUNTRY_AVERAGES[loc.country];
  const out = {};
  for (const g of GRADES) {
    const own = market?.prices[g];
    const [weekFrom, weekTo, per100] = own ?? avg.prices[g];
    out[g] = {
      eurPerKg: per100 / 100,
      weekFrom,
      weekTo,
      market: own ? `${market.label} (${market.code})` : avg.label,
      countryAverage: !own,
      reason: own ? null : market ? `${market.label} reported no ${GRADE_LABELS[g].toLowerCase()} price` : 'No Commission market for this location',
      note: (own ? market.notes?.[g] : avg.notes?.[g]) ?? null,
      source: own ? market.source : avg.source,
    };
  }
  return out;
}

/**
 * Mill yield range (%) for a location. With a Greek trial example picked, that trial's own oil %
 * is used for both ends, so the highest kg is never paired with the highest oil %.
 * Returns null where the visitor must enter it.
 */
export function defaultMillYield(locationId, exampleId = null) {
  const my = LOCATIONS[locationId]?.millYield;
  if (!my || my.kind === 'input') return null;
  if (my.kind === 'forecast') {
    return { kind: 'forecast', low: my.pct, high: my.pct, label: my.label, sources: [my.source] };
  }
  const ex = OLIVE_EXAMPLES.find((e) => e.id === exampleId);
  if (ex?.oilPct != null) {
    return { kind: 'labMill', low: ex.oilPct, high: ex.oilPct, label: `Oil % of the same trial trees (${LAB_MILL_RANGE.label.toLowerCase()})`, sources: [ex.source] };
  }
  return { kind: 'labMill', low: LAB_MILL_RANGE.low, high: LAB_MILL_RANGE.high, label: LAB_MILL_RANGE.label, sources: LAB_MILL_RANGE.sources };
}

// ─── Calculation ──────────────────────────────────────────────────────────────

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const inRange = (v, { min, max }) => isNum(v) && v >= min && v <= max;

function checkRange(errors, key, r, limits) {
  if (!r || !inRange(r.low, limits) || !inRange(r.high, limits)) errors.push(key);
  else if (r.low > r.high) errors.push(`${key}Order`);
}

/**
 * trees x olives per tree = olives; olives x mill yield = oil; oil split by grade share x bulk price
 * = gross value. Low and high are carried through every step.
 *
 * @param {object} p
 * @param {number} p.trees
 * @param {{low:number, high:number}} p.kgPerTree   olives per tree, kg
 * @param {{low:number, high:number}} p.millYieldPct oil extracted, % of olive weight
 * @param {{extraVirgin:number, virgin:number, lampante:number}} p.shares  whole percentages, total 100
 * @param {{extraVirgin:number, virgin:number, lampante:number}} p.pricesEurPerKg  needed only for grades with a share
 * @returns {{result: object|null, errors: string[]}}  result is null whenever any input is missing or invalid
 */
export function calculateGrove({ trees, kgPerTree, millYieldPct, shares, pricesEurPerKg } = {}) {
  const errors = [];
  if (!Number.isInteger(trees) || !inRange(trees, LIMITS.trees)) errors.push('trees');
  checkRange(errors, 'kgPerTree', kgPerTree, LIMITS.kgPerTree);
  checkRange(errors, 'millYieldPct', millYieldPct, LIMITS.millYieldPct);

  if (!shares || !GRADES.every((g) => Number.isInteger(shares[g]) && shares[g] >= 0 && shares[g] <= 100)) {
    errors.push('shares');
  } else if (GRADES.reduce((s, g) => s + shares[g], 0) !== 100) {
    errors.push('sharesTotal');
  }
  for (const g of GRADES) {
    if (shares?.[g] > 0 && !inRange(pricesEurPerKg?.[g], LIMITS.priceEurPerKg)) errors.push(`price.${g}`);
  }
  if (errors.length) return { result: null, errors };

  const olivesKg = { low: trees * kgPerTree.low, high: trees * kgPerTree.high };
  const oilKg = {
    low: olivesKg.low * (millYieldPct.low / 100),
    high: olivesKg.high * (millYieldPct.high / 100),
  };
  const byGrade = {};
  const grossValueEur = { low: 0, high: 0 };
  for (const g of GRADES) {
    const share = shares[g] / 100;
    const price = shares[g] > 0 ? pricesEurPerKg[g] : 0;
    const gOil = { low: oilKg.low * share, high: oilKg.high * share };
    const value = { low: gOil.low * price, high: gOil.high * price };
    byGrade[g] = { sharePct: shares[g], oilKg: gOil, eurPerKg: shares[g] > 0 ? price : null, valueEur: value };
    grossValueEur.low += value.low;
    grossValueEur.high += value.high;
  }
  return { result: { olivesKg, oilKg, byGrade, grossValueEur }, errors: [] };
}

export const RESULT_LABEL = 'Gross value of the oil at bulk prices, before harvest, milling and other costs';
