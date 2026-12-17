// Grove calculator section. Olives, oil and the gross value of the oil at bulk prices, from the
// visitor's own figures and the sourced assumptions in src/data/grove.js. No Claude call.

import { useEffect, useMemo, useState } from 'react';
import GroveForm from './GroveForm';
import GroveResults from './GroveResults';
import {
  EMPTY_FORM, setField, setShare, chooseExample, setOverride, resetOverride, resetAllOverrides, loadDemo, derive,
  aboutWeight, aboutEur,
} from './groveForm';

const btnCls =
  'text-xs font-mono text-body hover:text-ink border border-control hover:border-faint rounded px-3 py-1.5 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-fill/60 transition-colors';

export default function GroveCalculator() {
  const [state, setState] = useState(EMPTY_FORM);
  const view = useMemo(() => derive(state), [state]);

  const actions = useMemo(() => ({
    setField: (k, v) => setState((s) => setField(s, k, v)),
    setShare: (k, v) => setState((s) => setShare(s, k, v)),
    chooseExample: (id) => setState((s) => chooseExample(s, id)),
    setOverride: (k, v) => setState((s) => setOverride(s, k, v)),
    resetOverride: (k) => setState((s) => resetOverride(s, k)),
    resetAllOverrides: () => setState((s) => resetAllOverrides(s)),
  }), []);

  // Screen readers hear the result once typing pauses, not on every keystroke.
  const summary = view.result
    ? `Olives ${aboutWeight(view.result.olivesKg.low, view.result.olivesKg.high)}. ` +
      `Oil ${aboutWeight(view.result.oilKg.low, view.result.oilKg.high)}. ` +
      `Gross value ${aboutEur(view.result.grossValueEur.low, view.result.grossValueEur.high)}.`
    : '';
  const [announced, setAnnounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setAnnounced(summary), 800);
    return () => clearTimeout(t);
  }, [summary]);

  const isEmpty = state === EMPTY_FORM;

  return (
    <section className="px-3 md:px-6 pb-10" aria-labelledby="grove-title">
      <div className="flex items-center gap-3 mb-2">
        <span className="block w-2 h-2 rounded-full bg-brand-fill" aria-hidden="true" />
        <h2 id="grove-title" className="text-brand font-mono text-xs font-semibold tracking-[0.15em] uppercase">
          Grove Calculator
        </h2>
      </div>
      <p className="text-sm text-quiet mb-5 max-w-3xl">
        Estimate olives, oil and the gross value of the oil at bulk prices from your own grove figures.
      </p>

      {/* No overflow-hidden here: it would stop the results column from sticking */}
      <div className="bg-surface border border-line rounded-xl">
        <div className="flex items-center justify-between gap-3 flex-wrap px-4 md:px-6 py-3 border-b border-line">
          {state.demo ? (
            <p className="text-xs font-mono px-2 py-1 rounded border border-brand-fill/40 text-brand">
              Example, not your grove
            </p>
          ) : (
            <p className="text-xs text-faint">Results update as you type.</p>
          )}
          <div className="flex gap-2">
            <button type="button" className={btnCls} onClick={() => setState(loadDemo())}>
              Try an example
            </button>
            {!isEmpty && (
              <button type="button" className={btnCls} onClick={() => setState(EMPTY_FORM)}>
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5">
          <div className="md:col-span-2 p-4 md:p-6 border-b md:border-b-0 md:border-r border-line">
            <GroveForm state={state} view={view} actions={actions} />
          </div>
          <div className="md:col-span-3 p-4 md:p-6">
            {/* Sticky on desktop so the estimate stays in view while the form scrolls */}
            <div className="md:sticky md:top-4">
              <h3 className="text-xs font-mono text-quiet uppercase tracking-wide mb-4">Estimate</h3>
              <GroveResults view={view} />
              <p className="sr-only" aria-live="polite" aria-atomic="true">{announced}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
