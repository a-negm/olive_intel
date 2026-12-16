// Run with: npm test  (node --test, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGrove, locationPrices, defaultMillYield, LOCATIONS, MARKETS, COUNTRY_AVERAGES, OLIVE_EXAMPLES,
  GROVE_SOURCES, LAB_MILL_RANGE, DEFAULT_SHARES, GRADES,
} from './grove.js';
import { jaenLatest } from './market.js';
import { buildOutlookInput, inputHash } from '../../worker/outlook.js';

const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

const valid = {
  trees: 1000,
  kgPerTree: { low: 22, high: 26 },
  millYieldPct: { low: 22, high: 22 },
  shares: { extraVirgin: 100, virgin: 0, lampante: 0 },
  pricesEurPerKg: { extraVirgin: 3.03, virgin: 2.85, lampante: 2.70 },
};

test('sanity check: 22 to 26 t of olives at 22% gives 4.84 to 5.72 t of oil', () => {
  const { result, errors } = calculateGrove(valid);
  assert.deepEqual(errors, []);
  close(result.olivesKg.low, 22000);
  close(result.olivesKg.high, 26000);
  close(result.oilKg.low, 4840);
  close(result.oilKg.high, 5720);
  close(result.grossValueEur.low, 4840 * 3.03);
  close(result.grossValueEur.high, 5720 * 3.03);
});

test('oil is split by grade share and each grade gets its own price', () => {
  const { result } = calculateGrove({ ...valid, shares: { extraVirgin: 60, virgin: 30, lampante: 10 } });
  close(result.byGrade.extraVirgin.oilKg.low, 4840 * 0.6);
  close(result.byGrade.virgin.oilKg.high, 5720 * 0.3);
  close(result.byGrade.lampante.valueEur.low, 4840 * 0.1 * 2.70);
  close(result.grossValueEur.low, 4840 * (0.6 * 3.03 + 0.3 * 2.85 + 0.1 * 2.70));
});

test('shares must total 100', () => {
  for (const shares of [
    { extraVirgin: 60, virgin: 30, lampante: 0 },
    { extraVirgin: 100, virgin: 10, lampante: 0 },
    { extraVirgin: 50.5, virgin: 49.5, lampante: 0 },
    { extraVirgin: 110, virgin: -10, lampante: 0 },
  ]) {
    const { result, errors } = calculateGrove({ ...valid, shares });
    assert.equal(result, null, JSON.stringify(shares));
    assert.ok(errors.includes('sharesTotal') || errors.includes('shares'), JSON.stringify(shares));
  }
  assert.deepEqual(DEFAULT_SHARES, { extraVirgin: 100, virgin: 0, lampante: 0 });
});

test('empty or invalid input gives no result, not zero', () => {
  const cases = [
    undefined,
    {},
    { ...valid, trees: undefined },
    { ...valid, trees: 0 },
    { ...valid, trees: 12.5 },
    { ...valid, trees: NaN },
    { ...valid, trees: '1000' },
    { ...valid, kgPerTree: { low: null, high: 26 } },
    { ...valid, kgPerTree: { low: 0, high: 0 } },
    { ...valid, kgPerTree: { low: 30, high: 20 } },
    { ...valid, kgPerTree: { low: 20, high: 1000 } },
    { ...valid, millYieldPct: null },
    { ...valid, millYieldPct: { low: 0, high: 22 } },
    { ...valid, pricesEurPerKg: { extraVirgin: undefined } },
    { ...valid, shares: { extraVirgin: 0, virgin: 0, lampante: 100 }, pricesEurPerKg: { extraVirgin: 3.03 } },
  ];
  for (const c of cases) {
    const { result, errors } = calculateGrove(c);
    assert.equal(result, null, JSON.stringify(c));
    assert.ok(errors.length > 0, JSON.stringify(c));
  }
  // A grade with no share does not need a price.
  const { result } = calculateGrove({ ...valid, pricesEurPerKg: { extraVirgin: 3.03 } });
  assert.ok(result);
});

test('a missing price uses the country average and is flagged', () => {
  // Messinia reports extra virgin only: virgin and lampante come from the Greek average.
  const m = locationPrices('messinia');
  assert.equal(m.extraVirgin.countryAverage, false);
  close(m.extraVirgin.eurPerKg, 3.00);
  assert.equal(m.virgin.countryAverage, true);
  assert.equal(m.virgin.market, 'Greece average');
  close(m.virgin.eurPerKg, 2.10);
  assert.equal(m.virgin.weekFrom, '2026-11-16');
  assert.match(m.virgin.note, /Thin data/);
  assert.match(m.virgin.reason, /Messinia reported no virgin price/);

  // Lakonia has no market at all.
  const l = locationPrices('lakonia');
  for (const g of GRADES) assert.equal(l[g].countryAverage, true, g);
  assert.match(l.extraVirgin.reason, /No Commission market/);

  // Bari: extra virgin local, the rest from the Italian average, never from Jaén.
  const b = locationPrices('bari');
  close(b.extraVirgin.eurPerKg, 3.85);
  assert.equal(b.lampante.market, 'Italy average');
  close(b.lampante.eurPerKg, 2.38);

  // Granada reports virgin only.
  const g = locationPrices('granada');
  assert.equal(g.virgin.countryAverage, false);
  assert.equal(g.extraVirgin.market, 'Spain average');
  close(g.extraVirgin.eurPerKg, 3.1129);

  // No location ever takes a price from another country.
  for (const [id, loc] of Object.entries(LOCATIONS)) {
    const p = locationPrices(id);
    for (const gr of GRADES) {
      const country = p[gr].countryAverage ? loc.country : MARKETS[loc.market].country;
      assert.equal(country, loc.country, `${id} ${gr}`);
      assert.equal(p[gr].source, COUNTRY_AVERAGES[loc.country].source, `${id} ${gr}`);
    }
  }
});

test('Jaén prices share the latest Jaén week in market.js', () => {
  const j = jaenLatest();
  const p = locationPrices('jaen');
  for (const g of GRADES) {
    assert.equal(p[g].weekFrom, j.weekFrom, g);
    assert.equal(p[g].weekTo, j.weekTo, g);
    assert.equal(p[g].countryAverage, false, g);
  }
  close(p.extraVirgin.eurPerKg, j.extraVirginEurPerKg);
  close(p.lampante.eurPerKg, j.lampanteEurPerKg);
  close(p.virgin.eurPerKg, 2.85);
});

test('mill yield: Andalusia uses its own forecast; Greek trials use their own oil %', () => {
  assert.deepEqual(
    Object.fromEntries(['jaen', 'cordoba', 'sevilla', 'granada', 'malaga'].map((id) => [id, defaultMillYield(id).low])),
    { jaen: 19.9, cordoba: 17.1, sevilla: 15.8, granada: 20.6, malaga: 18 },
  );
  const jy = defaultMillYield('jaen');
  assert.equal(jy.low, jy.high);
  assert.equal(defaultMillYield('bari'), null);

  // Picking a trial pairs its kg with its own oil %: the 68 kg trees never get 25.5%.
  const a2 = defaultMillYield('messinia', 'gr-achaia-rainfed-15y');
  assert.deepEqual([a2.low, a2.high], [14.4, 14.4]);
  const own = defaultMillYield('messinia');
  assert.deepEqual([own.low, own.high], [13.46, 25.5]);
  assert.match(own.label, /lab mill, not a commercial mill/);
  assert.deepEqual(own.sources, [GROVE_SOURCES.horticulturae2025b, GROVE_SOURCES.horticulturae2025a]);
  const trialOil = OLIVE_EXAMPLES.filter((e) => e.oilPct != null).map((e) => e.oilPct);
  assert.equal(LAB_MILL_RANGE.low, Math.min(...trialOil));
  assert.equal(LAB_MILL_RANGE.high, Math.max(...trialOil));
});

test('olive examples: values, tree counts and sources as published', () => {
  const byId = Object.fromEntries(OLIVE_EXAMPLES.map((e) => [e.id, e]));
  assert.deepEqual(
    ['gr-lakonia-rainfed-30y', 'gr-achaia-rainfed-15y', 'gr-lakonia-rainfed-30y-2021', 'gr-lakonia-irrigated-30y-2021', 'gr-heraklion-irrigated-30y-2022']
      .map((id) => [byId[id].kgPerTree, byId[id].oilPct, byId[id].trees]),
    [[19.16, 18.11, 5], [68.0, 14.4, 3], [21.3, 13.46, 4], [40.4, 17.75, 4], [36.1, 25.5, 4]],
  );
  assert.equal(byId['ioc-catalonia-arbequina'].kgPerTree, 27.1);
  assert.equal(byId['ioc-andalusia-coratina'].kgPerTree, 13.1);
  for (const e of OLIVE_EXAMPLES) {
    assert.match(e.source.url, /^https:\/\//, e.id);
    assert.ok(e.kgPerTree > 0, e.id);
  }
  for (const [k, s] of Object.entries(GROVE_SOURCES)) {
    assert.match(s.url, /^https:\/\//, k);
    // Commission prices link to the readable page; the JSON feed is a second link.
    if (k.startsWith('ecPrices')) {
      assert.match(s.url, /agriculture\.ec\.europa\.eu/, k);
      assert.match(s.dataUrl, /api\.tech\.ec\.europa\.eu/, k);
    }
    assert.match(s.asOf, /^\d{4}-\d{2}-\d{2}$/, k);
  }
});

test('outlook hash is unchanged', async () => {
  assert.equal(await inputHash(buildOutlookInput()), 'f7beb724518bb1c607f4fccec3502f3c');
});
