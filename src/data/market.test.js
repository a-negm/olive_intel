// Run with: npm test  (node --test, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pctChange, formatPct, imfLatest, jaenLatest, production, PRODUCTION, SIGNALS, SOURCES, CROP_YEARS,
} from './market.js';
import { IMF_OLIVE_PRICE } from './imfOlivePrice.js';

const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('pctChange and formatPct', () => {
  assert.equal(pctChange(100, 110), 10);
  assert.equal(pctChange(0, 5), null);
  assert.equal(formatPct(3.666), '+3.7%');
  assert.equal(formatPct(-3.19), '−3.2%');
  assert.equal(formatPct(0), '0.0%');
  assert.equal(formatPct(null), null);
});

test('IMF series matches FRED sanity points and computes YoY', () => {
  const get = (m) => IMF_OLIVE_PRICE.find(([mm]) => mm === m)[1];
  close(get('2018-01'), 4795.52);
  close(get('2024-01'), 10281.37);
  close(get('2020-11'), 1389.97);
  close(get('2020-12'), 1313.41);
  assert.equal(IMF_OLIVE_PRICE.length, 106); // Jan 2018 .. Oct 2026, no gaps
  const l = imfLatest();
  assert.equal(l.month, '2026-10');
  close(l.value, 6146.64);
  assert.equal(l.yearAgoMonth, '2025-10');
  close(l.yoyPct, 3.667);
});

test('Jaén latest week from European Commission data', () => {
  const j = jaenLatest();
  assert.equal(j.weekFrom, '2026-11-30');
  assert.equal(j.weekTo, '2026-12-06');
  close(j.extraVirginEurPerKg, 3.03);
  close(j.lampanteEurPerKg, 2.70);
  close(j.extraVirginWowPct, -3.195);
});

test('IOC production figures and computed changes', () => {
  close(production('world', '2026/27'), 3743.7);
  close(production('spain', '2026/27'), 1602.596);
  close(pctChange(production('world', '2025/26'), production('world', '2026/27')), 9.274);
  close(pctChange(production('spain', '2025/26'), production('spain', '2026/27')), 23.753);
  close(production('turkiye', '2024/25'), 505);
  for (const key of PRODUCTION.chartCountries) {
    assert.ok(production(key, PRODUCTION.currentYear) > 0, key);
    assert.ok(production(key, PRODUCTION.priorYear) > 0, key);
  }
  assert.deepEqual(CROP_YEARS.map((c) => c.status), ['final', 'final', 'final', 'provisional', 'estimate', 'forecast']);
  close(production('spain', '2022/23'), 665.8);
});

test('every source and signal has a URL and an as-of date', () => {
  for (const [k, s] of Object.entries(SOURCES)) {
    assert.match(s.url, /^https:\/\//, k);
    assert.match(s.asOf, /^\d{4}-\d{2}-\d{2}$/, k);
  }
  for (const s of SIGNALS) {
    assert.match(s.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(s.source.url, /^https:\/\//);
  }
});
