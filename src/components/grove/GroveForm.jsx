// Grove calculator inputs: location, trees, olives per tree (with measured examples), oil quality
// split and the collapsed "Adjust assumptions" section. State lives in GroveCalculator.

import { useId, useRef, useState } from 'react';
import { LOCATIONS, VARIETIES, GRADE_LABELS, GRADES } from '@/data/grove';
import { priceText, pctText, weekText, shortSource, sortedExamples } from './groveForm';

const LOCATION_GROUPS = [
  ['Spain', ['jaen', 'cordoba', 'sevilla', 'granada', 'malaga']],
  ['Italy', ['bari']],
  ['Greece', ['messinia', 'lakonia', 'heraklion', 'chania']],
];

const labelCls = 'text-xs font-mono text-zinc-400 uppercase tracking-wide';
const inputCls = (invalid) =>
  `w-full bg-zinc-800 border ${invalid ? 'border-red-500/70' : 'border-zinc-700'} text-zinc-100 text-sm rounded-lg px-3 py-2 ` +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 transition-colors';
const smallBtnCls =
  'text-xs font-mono text-zinc-300 hover:text-zinc-100 border border-zinc-700 hover:border-zinc-500 rounded px-2.5 py-1 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 transition-colors';

function describedBy(...ids) {
  const s = ids.filter(Boolean).join(' ');
  return s || undefined;
}

function TextField({ id, label, value, onChange, error, hint, inputMode = 'decimal', badge, after }) {
  const hintId = hint ? `${id}-hint` : null;
  const errId = error ? `${id}-error` : null;
  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <label htmlFor={id} className={labelCls}>{label}</label>
        {badge}
      </div>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(hintId, errId)}
          className={inputCls(error)}
        />
        {after}
      </div>
      {hint && <p id={hintId} className="text-xs text-zinc-500">{hint}</p>}
      {error && <p id={errId} className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

function ChangedBadge() {
  return (
    <span className="text-xs font-mono px-1.5 rounded border border-amber-500/40 text-amber-300">Changed</span>
  );
}

// ─── Measured examples ────────────────────────────────────────────────────────

function ExampleList({ id, locationId, selectedId, onChoose }) {
  const filterId = useId();
  const [variety, setVariety] = useState('');
  const list = sortedExamples(locationId).filter((e) => !variety || e.variety === variety);
  return (
    <div id={id} className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3 flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <label htmlFor={filterId} className={labelCls}>Variety</label>
        <select
          id={filterId}
          value={variety}
          onChange={(e) => setVariety(e.target.value)}
          className="bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm rounded-lg px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
        >
          <option value="">All varieties</option>
          {VARIETIES.map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
        <span className="text-xs text-zinc-500">{list.length} measured {list.length === 1 ? 'example' : 'examples'}</span>
      </div>
      <ul className="flex flex-col gap-2">
        {list.map((e) => {
          const selected = e.id === selectedId;
          return (
            <li key={e.id} className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => onChoose(e.id)}
                aria-pressed={selected}
                className={`w-full text-left rounded-lg border px-3 py-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 ${
                  selected ? 'border-amber-500/50 bg-amber-500/5' : 'border-zinc-800 hover:border-zinc-600 bg-zinc-900'
                }`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-sm text-zinc-100">{e.kgPerTree} kg per tree</span>
                  <span className="text-xs text-zinc-300">{e.variety}</span>
                </span>
                <span className="block text-xs text-zinc-400">{e.place}</span>
                <span className="block text-xs text-zinc-500">
                  Tree age {e.treeAge} · {e.irrigation ? e.irrigation : 'irrigation not stated'} ·{' '}
                  {e.trees ? `${e.trees} trees measured` : 'trees measured: not stated'} · {e.period ?? 'period not stated'}
                </span>
              </button>
              <a
                href={e.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start text-xs text-zinc-500 hover:text-zinc-300 underline decoration-zinc-700 underline-offset-2"
              >
                Source: {shortSource(e.source)}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ─── Assumptions ──────────────────────────────────────────────────────────────

function MillFields({ state, view, onOverride, onReset, required }) {
  const baseId = useId();
  const sourceHint = (end) =>
    required ? null : `Source value: ${pctText(view.mill[end].default)}`;
  const field = (key, end, label) => (
    <TextField
      id={`${baseId}-${key}`}
      label={label}
      value={state.overrides[key] ?? (view.mill[end].default ?? '')}
      onChange={(v) => onOverride(key, v)}
      error={view.errors[key]}
      hint={sourceHint(end)}
      badge={view.mill[end].changed ? <ChangedBadge /> : null}
      after={view.mill[end].changed ? (
        <button type="button" className={smallBtnCls} onClick={() => onReset(key)} aria-label={`Reset mill yield ${end} to the source value`}>
          Reset
        </button>
      ) : null}
    />
  );
  return (
    <fieldset className="flex flex-col gap-2 min-w-0">
      <legend className={`${labelCls} mb-2`}>Mill yield (% of olive weight)</legend>
      {required && (
        <p className="text-xs text-zinc-400">
          No sourced mill yield for this location. Enter the share of the olive weight your mill extracts as oil.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {field('millLow', 'low', 'Low %')}
        {field('millHigh', 'high', 'High %')}
      </div>
      {!required && view.millDefault && <p className="text-xs text-zinc-500">{view.millDefault.label}.</p>}
    </fieldset>
  );
}

function Assumptions({ state, view, onOverride, onReset, onResetAll }) {
  const baseId = useId();
  return (
    <details className="group rounded-lg border border-zinc-800">
      <summary className="cursor-pointer list-none flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60">
        <span className={labelCls}>
          Adjust assumptions
          {view.changedCount > 0 && <span className="normal-case text-amber-300"> · {view.changedCount} changed</span>}
        </span>
        <span aria-hidden="true" className="text-zinc-500 text-xs transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="flex flex-col gap-4 px-3 pb-4 pt-1">
        {!view.location ? (
          <p className="text-xs text-zinc-400">Choose a location to see the sourced values.</p>
        ) : (
          <>
            {!view.millRequired && (
              <MillFields state={state} view={view} onOverride={onOverride} onReset={onReset} required={false} />
            )}
            <fieldset className="flex flex-col gap-3 min-w-0">
              <legend className={`${labelCls} mb-2`}>Bulk prices at origin (€ per kg)</legend>
              {GRADES.map((g) => {
                const p = view.prices[g];
                return (
                  <TextField
                    key={g}
                    id={`${baseId}-${g}`}
                    label={`${GRADE_LABELS[g]} price`}
                    value={state.overrides[g] ?? String(p.default)}
                    onChange={(v) => onOverride(g, v)}
                    error={view.errors[g]}
                    hint={`Source value: ${priceText(p.default)}, ${p.market}, ${weekText(p.weekFrom, p.weekTo)}`}
                    badge={p.changed ? <ChangedBadge /> : null}
                    after={p.changed ? (
                      <button type="button" className={smallBtnCls} onClick={() => onReset(g)} aria-label={`Reset ${GRADE_LABELS[g].toLowerCase()} price to the source value`}>
                        Reset
                      </button>
                    ) : null}
                  />
                );
              })}
            </fieldset>
            <button type="button" className={`${smallBtnCls} self-start`} onClick={onResetAll} disabled={view.changedCount === 0}>
              Reset all assumptions
            </button>
          </>
        )}
      </div>
    </details>
  );
}

// ─── Form ─────────────────────────────────────────────────────────────────────

export default function GroveForm({ state, view, actions }) {
  const id = useId();
  const [showExamples, setShowExamples] = useState(false);
  const examplesBtnRef = useRef(null);

  // Choosing an example closes the list and puts focus back on the button that opened it.
  function chooseAndClose(exampleId) {
    actions.chooseExample(exampleId);
    setShowExamples(false);
    examplesBtnRef.current?.focus();
  }
  const examplesId = `${id}-examples`;
  const kgHintId = `${id}-kg-hint`;

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => e.preventDefault()} noValidate>
      {/* Location */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-location`} className={labelCls}>Location</label>
        <select
          id={`${id}-location`}
          value={state.location}
          onChange={(e) => actions.setField('location', e.target.value)}
          className={inputCls(false)}
        >
          <option value="">Choose a location</option>
          {LOCATION_GROUPS.map(([country, ids]) => (
            <optgroup key={country} label={country}>
              {ids.map((l) => <option key={l} value={l}>{LOCATIONS[l].label}</option>)}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Trees */}
      <TextField
        id={`${id}-trees`}
        label="Number of trees"
        inputMode="numeric"
        value={state.trees}
        onChange={(v) => actions.setField('trees', v)}
        error={view.errors.trees}
      />

      {/* Olives per tree */}
      <fieldset className="flex flex-col gap-2 min-w-0" aria-describedby={kgHintId}>
        <legend className={`${labelCls} mb-1`}>Olives per tree (kg)</legend>
        <p id={kgHintId} className="text-xs text-zinc-500">
          Your own figures, as a low and a high year. There is no default.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <TextField id={`${id}-kg-low`} label="Low, kg" value={state.kgLow} onChange={(v) => actions.setField('kgLow', v)} error={view.errors.kgLow} />
          <TextField id={`${id}-kg-high`} label="High, kg" value={state.kgHigh} onChange={(v) => actions.setField('kgHigh', v)} error={view.errors.kgHigh} />
        </div>
        <button
          ref={examplesBtnRef}
          type="button"
          className={`${smallBtnCls} self-start`}
          aria-expanded={showExamples}
          aria-controls={examplesId}
          onClick={() => setShowExamples((s) => !s)}
        >
          {showExamples ? 'Hide measured examples' : 'See measured examples'}
        </button>
        {view.example && (
          <div className="text-xs rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-amber-200 flex flex-col gap-1">
            <p>
              Filled from {view.example.variety}, {view.example.place}. One trial, not a typical yield. Widen the range to match your grove.
            </p>
            {view.exampleElsewhere && <p>{view.exampleElsewhere}</p>}
            {view.exampleOptimistic && <p>{view.exampleOptimistic}</p>}
          </div>
        )}
        {showExamples && (
          <ExampleList id={examplesId} locationId={state.location} selectedId={state.exampleId} onChoose={chooseAndClose} />
        )}
      </fieldset>

      {/* Bari: mill yield is required, so it sits in the main form */}
      {view.millRequired && (
        <MillFields state={state} view={view} onOverride={actions.setOverride} onReset={actions.resetOverride} required />
      )}

      {/* Oil quality split */}
      <fieldset className="flex flex-col gap-2 min-w-0">
        <legend className={`${labelCls} mb-1`}>Oil quality split (%)</legend>
        <p className="text-xs text-zinc-500">
          Starts at 100% extra virgin. That is a starting point, not a typical split. Extra virgin is always the rest.
        </p>
        {/* items-end keeps the three boxes level when a label wraps at narrow widths */}
        <div className="grid grid-cols-3 gap-3 items-end">
          {['virgin', 'lampante'].map((k) => (
            <TextField
              key={k}
              id={`${id}-share-${k}`}
              label={`${GRADE_LABELS[k]} %`}
              inputMode="numeric"
              value={state[k]}
              onChange={(v) => actions.setShare(k, v)}
            />
          ))}
          <div className="flex flex-col gap-1.5">
            <span className={labelCls} id={`${id}-ev-label`}>Extra virgin %</span>
            <output
              aria-labelledby={`${id}-ev-label`}
              className="w-full bg-zinc-900 border border-dashed border-zinc-700 text-zinc-100 text-sm rounded-lg px-3 py-2 font-mono"
            >
              {view.shares.extraVirgin}
            </output>
          </div>
        </div>
        {state.shareCapped && (
          <p className="text-xs text-amber-300" role="status">
            {GRADE_LABELS[state.shareCapped.key]} capped at {state.shareCapped.max}% so the split totals 100%.
          </p>
        )}
      </fieldset>

      <Assumptions
        state={state}
        view={view}
        onOverride={actions.setOverride}
        onReset={actions.resetOverride}
        onResetAll={actions.resetAllOverrides}
      />
    </form>
  );
}
