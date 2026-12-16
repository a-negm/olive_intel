// Grove calculator results: olives, oil and gross value, each with its formula, plus the prices
// and mill yield used and their sources. Display rounding only; the calculation is exact.

import { GRADE_LABELS, GRADES, RESULT_LABEL } from '@/data/grove';
import { aboutWeight, aboutEur, isRange, priceText, pctText, kgText, weekText, shortSource } from './groveForm';

const linkCls = 'text-zinc-400 hover:text-zinc-200 underline decoration-zinc-700 underline-offset-2';

function Step({ n, title, value, children }) {
  return (
    <li className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-zinc-800/30 p-4 min-w-0">
      <span className="text-xs font-mono text-zinc-500 uppercase tracking-wide">{n} · {title}</span>
      <span className="text-xl md:text-2xl font-semibold font-mono text-zinc-100">{value}</span>
      <div className="text-xs font-mono text-zinc-400 leading-relaxed">{children}</div>
    </li>
  );
}

function Tag({ children, tone = 'zinc' }) {
  const tones = {
    zinc: 'border-zinc-700 text-zinc-300',
    amber: 'border-amber-500/40 text-amber-300',
  };
  return <span className={`text-xs font-mono px-1.5 py-0.5 rounded border ${tones[tone]}`}>{children}</span>;
}

function millText(mill) {
  return mill.low.value === mill.high.value
    ? pctText(mill.low.value)
    : `${pctText(mill.low.value)} to ${pctText(mill.high.value)}`;
}

function MillNote({ view }) {
  const { mill, millDefault, millRequired } = view;
  const changed = mill.low.changed || mill.high.changed;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-mono text-zinc-500 uppercase tracking-wide">Mill yield used</span>
      <p className="text-sm text-zinc-300">
        {millText(mill)}{' '}
        {millRequired && <span className="text-zinc-400">· your figure; no sourced mill yield for {view.location.label}.</span>}
        {!millRequired && changed && <span className="text-zinc-400">· includes your figure (source value {pctText(millDefault.low)}{millDefault.low !== millDefault.high ? ` to ${pctText(millDefault.high)}` : ''}).</span>}
        {!millRequired && !changed && <span className="text-zinc-400">· {millDefault.label}.</span>}
      </p>
      {!millRequired && millDefault.kind === 'labMill' && (
        <p className="text-xs text-zinc-400">A commercial mill can extract a different share.</p>
      )}
      {!millRequired && (
        <p className="text-xs flex flex-wrap gap-x-3">
          {millDefault.sources.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className={linkCls}>
              {s.url.includes('juntadeandalucia') ? 'Junta de Andalucía, aforo 2026/27' : shortSource(s)}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}

function PricesUsed({ view }) {
  const used = GRADES.filter((g) => view.shares[g] > 0);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-mono text-zinc-500 uppercase tracking-wide">Bulk prices used</span>
      <ul className="flex flex-col gap-2.5">
        {used.map((g) => {
          const p = view.prices[g];
          return (
            <li key={g} className="flex flex-col gap-1">
              <span className="text-sm text-zinc-300">
                {GRADE_LABELS[g]}: <span className="font-mono">{priceText(p.eurPerKg)}</span>
                {p.changed ? (
                  <span className="text-zinc-400"> · your price (source value {priceText(p.default)}, {p.market}, week of {weekText(p.weekFrom, p.weekTo)})</span>
                ) : (
                  <span className="text-zinc-400"> · {p.market}, week of {weekText(p.weekFrom, p.weekTo)}</span>
                )}
              </span>
              <span className="flex flex-wrap gap-1.5">
                {p.changed && <Tag tone="amber">Changed</Tag>}
                {p.countryAverage && <Tag>National average: {p.reason.charAt(0).toLowerCase() + p.reason.slice(1)}</Tag>}
                {p.note && <Tag tone="amber">{p.note}</Tag>}
              </span>
              <span className="text-xs flex flex-wrap gap-x-3">
                <a href={p.source.url} target="_blank" rel="noopener noreferrer" className={linkCls}>DG AGRI price page</a>
                <a href={p.source.dataUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>Data feed (JSON)</a>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const MISSING_TEXT = {
  location: 'a location',
  trees: 'the number of trees',
  'olives per tree': 'olives per tree (low and high)',
  'mill yield': 'the mill yield (low and high)',
};

function listText(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export default function GroveResults({ view }) {
  const r = view.result;
  return (
    <div className="flex flex-col gap-5">
      {!r ? (
        <div className="rounded-xl border border-dashed border-zinc-800 px-4 py-10 text-center">
          <p className="text-sm text-zinc-400">
            {view.missing.length
              ? `Enter ${listText(view.missing.map((m) => MISSING_TEXT[m]))} to see olives, oil and gross value.`
              : 'Check the highlighted fields to see the estimate.'}
          </p>
        </div>
      ) : (
        <>
          <ol className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <Step n={1} title="Olives" value={aboutWeight(r.olivesKg.low, r.olivesKg.high)}>
              {view.trees.toLocaleString('en-GB')} trees × {kgText(view.kg.low, view.kg.high)} per tree
            </Step>
            <Step n={2} title="Oil" value={aboutWeight(r.oilKg.low, r.oilKg.high)}>
              olives × {millText(view.mill)} mill yield
            </Step>
            <Step n={3} title="Gross value" value={aboutEur(r.grossValueEur.low, r.grossValueEur.high)}>
              oil ×{' '}
              {GRADES.filter((g) => view.shares[g] > 0).map((g, i) => (
                <span key={g} className="block">
                  {i > 0 ? '+ ' : ''}{view.shares[g]}% {GRADE_LABELS[g].toLowerCase()} × {priceText(view.prices[g].eurPerKg)}
                </span>
              ))}
            </Step>
          </ol>

          {(isRange(r.oilKg.low, r.oilKg.high) || isRange(r.grossValueEur.low, r.grossValueEur.high)) && (
            <p className="text-sm text-zinc-300">
              The range pairs the lowest inputs together and the highest inputs together, so it is wide on purpose. It is not a prediction.
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 border-t border-zinc-800 pt-5">
            <MillNote view={view} />
            <PricesUsed view={view} />
          </div>

          {view.example && (
            <p className="text-xs text-zinc-400">
              Olives per tree from {view.example.variety}, {view.example.place} ({view.example.trees ? `${view.example.trees} trees` : 'number of trees not stated'}, {view.example.period ?? 'period not stated'}).{' '}
              <a href={view.example.source.url} target="_blank" rel="noopener noreferrer" className={linkCls}>{shortSource(view.example.source)}</a>
            </p>
          )}
        </>
      )}

      <p className="text-sm text-zinc-300 border-t border-zinc-800 pt-4">
        {RESULT_LABEL}. Yields vary a lot from year to year.
      </p>
    </div>
  );
}
