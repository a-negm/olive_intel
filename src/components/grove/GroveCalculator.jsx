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
  'text-xs font-mono text-zinc-300 hover:text-zinc-100 border border-zinc-700 hover:border-zinc-500 rounded px-3 py-1.5 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 transition-colors';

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
        <span className="block w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
        <h2 id="grove-title" className="text-amber-500 font-mono text-xs font-semibold tracking-[0.15em] uppercase">
          Grove Calculator
        </h2>
      </div>
      <p className="text-sm text-zinc-400 mb-5 max-w-3xl">
        Estimate olives, oil and the gross value of the oil at bulk prices from your own grove figures.
      </p>

      {/* No overflow-hidden here: it would stop the results column from sticking */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl">
        <div className="flex items-center justify-between gap-3 flex-wrap px-4 md:px-6 py-3 border-b border-zinc-800">
          {state.demo ? (
            <p className="text-xs font-mono px-2 py-1 rounded border border-amber-500/40 text-amber-300">
              Example, not your grove
            </p>
          ) : (
            <p className="text-xs text-zinc-500">Results update as you type.</p>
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
          <div className="md:col-span-2 p-4 md:p-6 border-b md:border-b-0 md:border-r border-zinc-800">
            <GroveForm state={state} view={view} actions={actions} />
          </div>
          <div className="md:col-span-3 p-4 md:p-6">
            {/* Sticky on desktop so the estimate stays in view while the form scrolls */}
            <div className="md:sticky md:top-4">
              <h3 className="text-xs font-mono text-zinc-400 uppercase tracking-wide mb-4">Estimate</h3>
              <GroveResults view={view} />
              <p className="sr-only" aria-live="polite" aria-atomic="true">{announced}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
