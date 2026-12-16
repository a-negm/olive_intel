// Run with: npm test  (node --test, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_FORM, setField, setShare, chooseExample, setOverride, resetOverride, resetAllOverrides, loadDemo, derive,
  parseNumber, aboutWeight, aboutEur, priceText, weekText, sortedExamples, DEMO_EXAMPLE_ID,
} from './groveForm.js';
import { OLIVE_EXAMPLES } from '../../data/grove.js';

const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

const fill = (state, fields) => Object.entries(fields).reduce((s, [k, v]) => setField(s, k, v), state);

test('empty form: no result and no errors', () => {
  const d = derive(EMPTY_FORM);
  assert.equal(d.result, null);
  assert.deepEqual(d.errors, {});
  assert.deepEqual(d.missing, ['location', 'trees', 'olives per tree']);
  assert.deepEqual(d.shares, { virgin: 0, lampante: 0, extraVirgin: 100 });
});

test('Try an example: 100 trees in Heraklion with the Heraklion trial, labelled until changed', () => {
  const s = loadDemo();
  assert.equal(s.demo, true);
  const d = derive(s);
  assert.equal(d.example.id, DEMO_EXAMPLE_ID);
  assert.equal(d.exampleElsewhere, null);
  // Trial's own oil %, never the lab-mill range.
  assert.deepEqual([d.mill.low.value, d.mill.high.value], [25.5, 25.5]);
  close(d.result.olivesKg.low, 3610);
  close(d.result.oilKg.high, 920.55);
  close(d.result.grossValueEur.low, 920.55 * 3.225);
  assert.equal(aboutWeight(d.result.oilKg.low, d.result.oilKg.high), 'about 920 kg');
  assert.equal(aboutEur(d.result.grossValueEur.low, d.result.grossValueEur.high), 'about €3,000');

  assert.equal(setField(s, 'trees', '120').demo, false);
  assert.equal(setShare(s, 'virgin', '10').demo, false);
});

test('optimistic note: shown for the top Greek oil share, derived from the data', () => {
  const d = derive(loadDemo());
  assert.equal(
    d.exampleOptimistic,
    "This trial's 25.5% oil share is the highest of the Greek examples, so this estimate is on the optimistic side.",
  );
  // Not for a lower trial, not once the visitor's own mill yield replaces the trial's, and not
  // when the claim stops being true in the data.
  assert.equal(derive(chooseExample(loadDemo(), 'gr-achaia-rainfed-15y')).exampleOptimistic, null);
  assert.equal(derive(setOverride(loadDemo(), 'millLow', '20')).exampleOptimistic, null);
  const ex = OLIVE_EXAMPLES.find((e) => e.id === 'gr-lakonia-irrigated-30y-2021');
  const saved = ex.oilPct;
  ex.oilPct = 30;
  try {
    assert.equal(derive(loadDemo()).exampleOptimistic, null);
  } finally {
    ex.oilPct = saved;
  }
});

test('examples list the chosen location country first', () => {
  const countries = (loc) => sortedExamples(loc).map((e) => e.country);
  assert.deepEqual(countries('jaen').slice(0, 7), Array(7).fill('ES'));
  assert.deepEqual(countries('chania').slice(0, 5), Array(5).fill('EL'));
  assert.equal(sortedExamples('').length, OLIVE_EXAMPLES.length);
  for (const e of OLIVE_EXAMPLES) assert.ok(['EL', 'ES'].includes(e.country), e.id);
});

test('example fill sets low and high; typing kg drops the example and its oil %', () => {
  let s = fill(EMPTY_FORM, { location: 'messinia', trees: '200' });
  s = chooseExample(s, 'gr-achaia-rainfed-15y');
  assert.deepEqual([s.kgLow, s.kgHigh], ['68', '68']);
  let d = derive(s);
  assert.deepEqual([d.mill.low.value, d.mill.high.value], [14.4, 14.4]);
  assert.equal(d.exampleElsewhere, 'Measured in Kagkadi, Achaia, Greece, not in Messinia, Greece.');

  s = setField(s, 'kgHigh', '90');
  d = derive(s);
  assert.equal(d.example, null);
  assert.deepEqual([d.mill.low.value, d.mill.high.value], [13.46, 25.5]);
  assert.equal(d.millDefault.sources.length, 2);
  close(d.result.oilKg.low, 200 * 68 * 0.1346);
  close(d.result.oilKg.high, 200 * 90 * 0.255);

  // An Andalusian example in an Andalusian province is not flagged as elsewhere.
  d = derive(chooseExample(fill(EMPTY_FORM, { location: 'jaen' }), 'ioc-andalusia-frantoio'));
  assert.equal(d.exampleElsewhere, null);
  d = derive(chooseExample(fill(EMPTY_FORM, { location: 'jaen' }), 'ioc-catalonia-picual'));
  assert.match(d.exampleElsewhere, /Catalonia/);
});

test('Bari: mill yield is required, prices fall back to the Italian average', () => {
  let s = fill(EMPTY_FORM, { location: 'bari', trees: '500', kgLow: '15', kgHigh: '25' });
  let d = derive(s);
  assert.equal(d.millRequired, true);
  assert.deepEqual(d.missing, ['mill yield']);
  assert.equal(d.result, null);

  s = setOverride(setOverride(s, 'millLow', '14'), 'millHigh', '18');
  d = derive(s);
  assert.equal(d.mill.low.changed, false); // no default, so not marked as changed
  close(d.result.oilKg.low, 500 * 15 * 0.14);
  close(d.result.oilKg.high, 500 * 25 * 0.18);
  close(d.prices.extraVirgin.eurPerKg, 3.85);
  assert.equal(d.prices.virgin.market, 'Italy average');
  assert.equal(d.prices.virgin.countryAverage, true);

  // Reset all keeps the required Bari figures.
  const r = derive(resetAllOverrides(s));
  assert.ok(r.result);
});

test('fallback price: Lakonia uses the Greek average, flagged, with the thin-data note', () => {
  const s = fill(EMPTY_FORM, { location: 'lakonia', trees: '100', kgLow: '20', kgHigh: '30' });
  const d = derive(setShare(s, 'virgin', '40'));
  for (const g of ['extraVirgin', 'virgin', 'lampante']) assert.equal(d.prices[g].countryAverage, true, g);
  assert.match(d.prices.virgin.note, /Thin data/);
  assert.equal(weekText(d.prices.virgin.weekFrom, d.prices.virgin.weekTo), '16 to 22 Nov 2026');
  close(d.result.byGrade.virgin.eurPerKg, 2.10);
});

test('assumptions: changed values are marked and reset individually or all at once', () => {
  let s = fill(EMPTY_FORM, { location: 'jaen', trees: '1000', kgLow: '22', kgHigh: '26' });
  assert.equal(derive(s).changedCount, 0);
  close(derive(s).result.oilKg.low, 22000 * 0.199);

  s = setOverride(s, 'millLow', '22');
  s = setOverride(s, 'millHigh', '22');
  s = setOverride(s, 'extraVirgin', '3.5');
  s = setOverride(s, 'lampante', '2.70'); // same as the sourced price: not a change
  let d = derive(s);
  assert.equal(d.changedCount, 3);
  assert.equal(d.prices.lampante.changed, false);
  close(d.result.oilKg.low, 4840);
  close(d.result.oilKg.high, 5720);
  close(d.result.grossValueEur.low, 4840 * 3.5);

  d = derive(resetOverride(s, 'extraVirgin'));
  assert.equal(d.prices.extraVirgin.changed, false);
  close(d.prices.extraVirgin.eurPerKg, 3.03);
  assert.equal(d.changedCount, 2);

  d = derive(resetAllOverrides(s));
  assert.equal(d.changedCount, 0);
  assert.deepEqual([d.mill.low.value, d.mill.high.value], [19.9, 19.9]);

  // A cleared field is missing, not silently the source value.
  d = derive(setOverride(s, 'extraVirgin', ''));
  assert.match(d.errors.extraVirgin, /reset to the source value/);
  assert.equal(d.result, null);

  // Changing location clears overrides, since the defaults behind them change.
  assert.deepEqual(setField(s, 'location', 'cordoba').overrides, {});
});

test('quality split: extra virgin is the rest and the total can never pass 100', () => {
  let s = setShare(EMPTY_FORM, 'virgin', '30');
  s = setShare(s, 'lampante', '90');
  assert.equal(s.lampante, '70');
  assert.deepEqual(s.shareCapped, { key: 'lampante', max: 70 });
  let d = derive(s);
  assert.deepEqual(d.shares, { virgin: 30, lampante: 70, extraVirgin: 0 });

  s = setShare(s, 'virgin', '');
  d = derive(s);
  assert.deepEqual(d.shares, { virgin: 0, lampante: 70, extraVirgin: 30 });

  // Non-numbers are ignored, not stored.
  assert.equal(setShare(s, 'virgin', 'abc').virgin, '');
  assert.equal(setShare(s, 'virgin', '-5').virgin, '');
  assert.equal(setShare(s, 'virgin', '2.5').virgin, '');

  for (const [v, l] of [['0', '0'], ['100', '50'], ['55', '55']]) {
    const sh = derive(setShare(setShare(EMPTY_FORM, 'virgin', v), 'lampante', l)).shares;
    assert.equal(sh.virgin + sh.lampante + sh.extraVirgin, 100, `${v}/${l}`);
    assert.ok(sh.extraVirgin >= 0);
  }
});

test('field errors only for invalid values, next to the right field', () => {
  const d = derive(fill(EMPTY_FORM, { location: 'jaen', trees: '12.5', kgLow: '30', kgHigh: '20' }));
  assert.match(d.errors.trees, /whole number/);
  assert.match(d.errors.kgHigh, /at least the low/);
  assert.equal(d.result, null);
  const d2 = derive(fill(EMPTY_FORM, { location: 'jaen', trees: '100', kgLow: '400', kgHigh: '' }));
  assert.match(d2.errors.kgLow, /0.1 to 300/);
  assert.equal(d2.errors.kgHigh, undefined);
  assert.equal(derive(setOverride(fill(EMPTY_FORM, { location: 'jaen' }), 'virgin', '0')).errors.virgin, `Enter a price from €0.01 to €50 per kg.`);
});

test('parsing and display formatting', () => {
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('19,5'), 19.5);
  assert.ok(Number.isNaN(parseNumber('1e3')));
  assert.ok(Number.isNaN(parseNumber('2.5', { integer: true })));
  assert.equal(aboutWeight(4840, 5720), 'about 4.8 to 5.7 t');
  assert.equal(aboutWeight(850, 1200), 'about 0.85 to 1.2 t');
  assert.equal(aboutWeight(361, 361), 'about 360 kg');
  assert.equal(aboutEur(14665.2, 17331.6), 'about €15,000 to €17,000');
  assert.equal(priceText(3.225), '€3.225/kg');
  assert.equal(priceText(3.1129), '€3.1129/kg');
  assert.equal(priceText(3), '€3.00/kg');
  assert.equal(weekText('2026-11-30', '2026-12-06'), '30 Nov to 6 Dec 2026');
});
