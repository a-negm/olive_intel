// Single source of truth for market figures shown in Olive Intel.
//
// Rules:
// - Every value carries its unit, period, status, source URL and as-of date.
// - Values are copied as published. Percentage changes are computed in code (see helpers below).
// - Never estimate. If a figure cannot be sourced, leave it out.
// - Crop-year status labels (final / provisional / estimate / forecast) follow the European
//   Commission's labelling of the same IOC series (DG AGRI slides of 26 Nov 2026, slide 5).

import { IMF_OLIVE_PRICE, IMF_OLIVE_PRICE_META } from './imfOlivePrice.js';

// ─── Sources ──────────────────────────────────────────────────────────────────

export const SOURCES = {
  imf: {
    name: IMF_OLIVE_PRICE_META.sourceName,
    url: IMF_OLIVE_PRICE_META.sourceUrl,
    asOf: IMF_OLIVE_PRICE_META.asOf,
  },
  ecWeeklyPrices: {
    name: 'European Commission, DG AGRI, weekly olive oil prices',
    url: 'https://agriculture.ec.europa.eu/data-and-analysis/markets/price-data/price-monitoring-sector/olive-oil_en',
    file: 'olive-oil-market-prices_en.xlsx ("Weekly price developments: olive oil")',
    asOf: '2026-12-14', // file date shown on the Commission page
  },
  iocBalances: {
    name: 'International Olive Council, olive oil balances (CEP.17/R.122/Doc. 2)',
    url: 'https://www.internationaloliveoil.org/wp-content/uploads/2026/12/Balances-FINAL-SWG.xlsx',
    asOf: '2026-11-25',
    asOfNote:
      'Workbook last modified 25 Nov 2026 (file metadata); uploaded to the IOC site in Dec 2026. ' +
      'Its cover sheets still read "November 2025", which appears to be template text.',
  },
  iocRelease: {
    name: 'International Olive Council, "IOC olive market estimates 2026/2027"',
    url: 'https://www.internationaloliveoil.org/ioc-olive-market-estimates-2026-2027/',
    asOf: '2026-11-24',
  },
  mapaAforo: {
    name: 'Spanish Ministry of Agriculture, Fisheries and Food (MAPA), first 2026/27 olive oil aforo',
    url: 'https://www.mapa.gob.es/es/prensa/ultimas-noticias/detalle_noticias/la-producci-n-de-aceite-de-oliva-alcanzar--1-6-millones-de-toneladas-en-la-campa-a-2026-27--seg-n-las-primeras-estimaciones-del-aforo--/a6628c68-aa06-4178-ae41-3cb339da642c',
    asOf: '2026-10-01',
  },
  ecSlides: {
    name: 'European Commission, AGRI E.4, "Market situation in the olive oil and table olives sectors" (Expert Group for Agricultural Markets)',
    url: 'https://agriculture.ec.europa.eu/document/download/beb64ad4-c447-4fe3-92b8-7c0be682065b_en?filename=market-situation-olive-oil-table-olives_en.pdf',
    asOf: '2026-11-26',
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Percentage change from `from` to `to`, or null if not computable. */
export function pctChange(from, to) {
  if (typeof from !== 'number' || typeof to !== 'number' || from === 0) return null;
  return ((to - from) / from) * 100;
}

/** Formats a percentage with sign and one decimal, using a real minus sign. */
export function formatPct(pct) {
  if (pct === null || Number.isNaN(pct)) return null;
  const abs = Math.abs(pct).toFixed(1);
  if (abs === '0.0') return '0.0%';
  return `${pct > 0 ? '+' : '−'}${abs}%`;
}

/** Thousand tonnes to million tonnes with 2 decimals, rounding half up (1,295 kt -> "1.30"). */
export function millionsText(kt) {
  return (Math.round(kt / 10) / 100).toFixed(2);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}
export function formatDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// ─── IMF benchmark price (monthly) ────────────────────────────────────────────

export const IMF_PRICE = {
  label: 'IMF benchmark price',
  unit: 'USD/t',
  definition: IMF_OLIVE_PRICE_META.definition,
  explanation:
    'The IMF price is a delivered international benchmark (extra virgin, ex-tanker U.K.). ' +
    'Jaén is a bulk price at origin, so the two can differ and move in opposite directions.',
  series: IMF_OLIVE_PRICE, // [YYYY-MM, USD/t]
  source: SOURCES.imf,
};

export function imfLatest() {
  const [month, value] = IMF_OLIVE_PRICE[IMF_OLIVE_PRICE.length - 1];
  const [y, m] = month.split('-');
  const prior = IMF_OLIVE_PRICE.find(([mm]) => mm === `${Number(y) - 1}-${m}`);
  return {
    month,
    value,
    yearAgoMonth: prior?.[0] ?? null,
    yearAgoValue: prior?.[1] ?? null,
    yoyPct: prior ? pctChange(prior[1], value) : null,
  };
}

// ─── Jaén bulk prices at origin (weekly, European Commission) ────────────────
// Market "Jaén", Member State Spain. Published in EUR per 100 kg.

export const JAEN_WEEKLY = {
  unit: 'EUR per 100 kg',
  basis: 'Bulk price at origin (not retail or bottled)',
  source: SOURCES.ecWeeklyPrices,
  // [week from, week to, extra virgin, lampante]
  weeks: [
    ['2026-10-12', '2026-10-18', 329, 291],
    ['2026-10-19', '2026-10-25', 324, 289],
    ['2026-10-26', '2026-11-01', 311, 280],
    ['2026-11-02', '2026-11-08', 301, 274],
    ['2026-11-09', '2026-11-15', 301, 274],
    ['2026-11-16', '2026-11-22', 311, 274],
    ['2026-11-23', '2026-11-29', 313, 276],
    ['2026-11-30', '2026-12-06', 303, 270],
  ],
  notes: [
    'Recheck the Commission file before each release. A secondary report (Poolred via ASAJA-Jaén, ' +
      'week of 8 to 14 Dec 2026, only 6 operations) showed lower prices; it is not used here.',
  ],
};

export function jaenLatest() {
  const w = JAEN_WEEKLY.weeks;
  const [from, to, evoo, lampante] = w[w.length - 1];
  const prev = w[w.length - 2];
  return {
    weekFrom: from,
    weekTo: to,
    extraVirginEurPerKg: evoo / 100,
    lampanteEurPerKg: lampante / 100,
    extraVirginWowPct: prev ? pctChange(prev[2], evoo) : null,
  };
}

// ─── Production (IOC balances, thousand tonnes of olive oil) ─────────────────

export const CROP_YEARS = [
  { id: '2021/22', status: 'final' },
  { id: '2022/23', status: 'final' },
  { id: '2023/24', status: 'final' },
  { id: '2024/25', status: 'provisional' },
  { id: '2025/26', status: 'estimate' },
  { id: '2026/27', status: 'forecast' },
];

// IOC flags: 'Q'/'q' = official figures forwarded by the country,
// '*' = figures estimated or adjusted by the IOC Secretariat.
export const PRODUCTION = {
  unit: 'thousand tonnes',
  source: SOURCES.iocBalances,
  countries: {
    world:    { label: 'World',    values: { '2021/22': 3414.5, '2022/23': 2760, '2023/24': 2589,  '2024/25': 3560.5,   '2025/26': 3426, '2026/27': 3743.7 } },
    eu:       { label: 'EU-27',    values: { '2023/24': 1549,  '2024/25': 2112,     '2025/26': 2019, '2026/27': 2390.9 }, flags: { '2025/26': '*', '2026/27': '*' } },
    spain:    { label: 'Spain',    values: { '2021/22': 1491.5, '2022/23': 665.8, '2023/24': 854.5, '2024/25': 1421.097, '2025/26': 1295, '2026/27': 1602.596 }, flags: { '2025/26': 'Q', '2026/27': 'Q' } },
    italy:    { label: 'Italy',    values: { '2023/24': 328.5, '2024/25': 248,      '2025/26': 325,  '2026/27': 280 },  flags: { '2025/26': 'Q', '2026/27': 'Q' } },
    greece:   { label: 'Greece',   values: { '2023/24': 192,   '2024/25': 250,      '2025/26': 235,  '2026/27': 300 },  flags: { '2025/26': '*', '2026/27': '*' } },
    portugal: { label: 'Portugal', values: { '2023/24': 160.9, '2024/25': 177,      '2025/26': 150,  '2026/27': 195 },  flags: { '2025/26': 'Q', '2026/27': 'Q' } },
    tunisia:  { label: 'Tunisia',  values: { '2023/24': 220,   '2024/25': 340,      '2025/26': 450,  '2026/27': 303.5 }, flags: { '2025/26': '*', '2026/27': '*' } },
    turkiye:  { label: 'Türkiye',  values: { '2023/24': 215,   '2024/25': 505,      '2025/26': 310,  '2026/27': 320 },  flags: { '2025/26': 'Q', '2026/27': 'Q' } },
    morocco:  { label: 'Morocco',  values: { '2023/24': 106,   '2024/25': 90,       '2025/26': 160,  '2026/27': 138.9 }, flags: { '2025/26': '*', '2026/27': '*' } },
  },
  chartCountries: ['spain', 'italy', 'greece', 'portugal', 'tunisia', 'turkiye', 'morocco'],
  currentYear: '2026/27',
  priorYear: '2025/26',
  // World growth is shown without a percentage because published rates disagree:
  worldGrowthNote: 'Up on 2025/26. Published growth rates differ by source.',
  worldGrowthDiscrepancy: [
    'IOC release (24 Nov 2026) states +6.4% for 2026/27 vs 2025/26.',
    'IOC balances workbook (modified 25 Nov 2026): 3,426 kt (2025/26) to 3,743.7 kt (2026/27), which is +9.3%.',
    'European Commission slides (26 Nov 2026) show EU +17% on a 2025/26 EU base of 2,049 kt (IOC workbook: 2,019 kt). ' +
      'A world rate of about +13% was reported for those slides but is in a chart image and could not be verified.',
    'No later IOC revision was found that reconciles these figures.',
  ],
};

export function production(countryKey, cropYear) {
  return PRODUCTION.countries[countryKey]?.values[cropYear] ?? null;
}

// ─── Market signals (editorial tags, each with a dated primary source) ───────
// Tags are written by hand ("editorial"), not generated by Claude.

export const SIGNALS = [
  {
    id: 'ec-tunisia-imports-2025-26',
    date: '2026-11-26',
    text: 'EU imports from Tunisia rose in 2025/26; zero-duty quota fully allocated for the ninth year running',
    tag: 'WATCH',
    explanation: 'Duty-free Tunisian oil adds to EU supply',
    // Slide titles (text, not chart images): slide 13 "Imports from TN increased in 2025/26";
    // slide 14 "Imports from TN under zero duty quota fully allocated (for the nineth consecutive year)".
    source: { name: 'European Commission', url: SOURCES.ecSlides.url },
  },
  {
    id: 'ioc-2026-27-forecast',
    date: '2026-11-24',
    text: 'IOC forecasts 2026/27 world production at 3.74M t, up on 2025/26',
    tag: 'BEARISH PRICE',
    explanation: 'More supply tends to weigh on prices',
    source: { name: 'International Olive Council', url: SOURCES.iocRelease.url },
  },
  {
    id: 'mapa-aforo-2026-27',
    date: '2026-10-01',
    text: "Spain's ministry puts Andalusia's 2026/27 harvest at 1.26M t, up 29% (preliminary)",
    tag: 'BEARISH PRICE',
    explanation: 'A larger Spanish harvest adds supply',
    // MAPA first aforo: Andalucía 1,261,200 t (+29%); national 1,602,596 t (+23%); "carácter preliminar".
    source: { name: 'Spanish Ministry of Agriculture (MAPA)', url: SOURCES.mapaAforo.url },
  },
];
