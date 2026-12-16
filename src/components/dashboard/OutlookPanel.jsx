// Claude market outlook panel. Reads the stored outlook from GET /api/outlook; the
// browser never calls Claude directly. Shows an "unavailable" note when none exists.

import { useEffect, useState } from 'react';

const DIRECTION_STYLES = {
  BEARISH: 'bg-red-500/15 text-red-400 border border-red-500/30',
  BULLISH: 'bg-green-500/15 text-green-400 border border-green-500/30',
  NEUTRAL: 'bg-zinc-700/40 text-zinc-300 border border-zinc-600/30',
};

const UNAVAILABLE_MESSAGE = 'The market outlook is being rebuilt on the sourced data shown on this page.';

function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ─── States ───────────────────────────────────────────────────────────────────

function LoadingState() {
  return (
    <div className="flex flex-col gap-3 p-6">
      <div className="h-4 w-48 rounded-md bg-zinc-800 animate-pulse" />
      <div className="h-4 w-full max-w-md rounded-md bg-zinc-800 animate-pulse" />
    </div>
  );
}

function NoteState({ message }) {
  return (
    <div className="flex items-center gap-3 px-6 py-8">
      <span className="text-[10px] font-mono uppercase tracking-wide px-2 py-0.5 rounded border border-zinc-700 text-zinc-400">
        Being updated
      </span>
      <p className="text-zinc-400 text-sm">{message}</p>
    </div>
  );
}

function SignalList({ title, items, dotClass }) {
  if (!items?.length) return null;
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wide">{title}</span>
      <ul className="flex flex-col gap-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className={`mt-1.5 block w-1.5 h-1.5 rounded-full flex-none ${dotClass}`} />
            <span className="text-zinc-300 text-sm leading-snug">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OutlookContent({ outlook }) {
  const badge = DIRECTION_STYLES[outlook.direction] ?? DIRECTION_STYLES.NEUTRAL;
  const confidence = String(outlook.confidence ?? '').toLowerCase();

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center gap-4 flex-wrap">
        <span className={`px-4 py-1.5 rounded-lg border font-mono text-xl font-bold tracking-widest ${badge}`}>
          {outlook.direction}
        </span>
        {confidence && (
          <span className="text-xs font-mono text-zinc-400 uppercase tracking-wide">
            Confidence: {confidence}
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <SignalList title="Key Drivers"       items={outlook.key_drivers} dotClass="bg-zinc-500" />
        <SignalList title="Key Risks to Call" items={outlook.key_risks}   dotClass="bg-amber-500/60" />
      </div>
      {outlook.summary && (
        <div className="border-t border-zinc-800 pt-5">
          <p className="text-zinc-300 text-sm leading-relaxed">{outlook.summary}</p>
        </div>
      )}
    </div>
  );
}

// ─── Panel ────────────────────────────────────────────────────────────────────

export default function OutlookPanel() {
  const [state, setState] = useState({ phase: 'loading', data: null });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/outlook', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => {
        if (!cancelled) setState({ phase: 'done', data });
      });
    return () => { cancelled = true; };
  }, []);

  const { phase, data } = state;
  const hasOutlook = data && (data.status === 'ok' || data.status === 'stale') && data.outlook;
  const updated = hasOutlook ? formatDate(data.generated_at) : null;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
        <div className="flex items-center gap-2.5">
          <span className="block w-2 h-2 rounded-full bg-amber-500" />
          <span className="text-amber-500 font-mono text-xs font-semibold tracking-[0.15em] uppercase">
            Claude Market Outlook
          </span>
        </div>
        {updated && (
          <span className="text-[10px] font-mono text-zinc-500">Updated on {updated}</span>
        )}
      </div>

      {/* Body */}
      {phase === 'loading' && <LoadingState />}
      {phase === 'done' && hasOutlook && <OutlookContent outlook={data.outlook} />}
      {phase === 'done' && !hasOutlook && <NoteState message={data?.message ?? UNAVAILABLE_MESSAGE} />}
    </div>
  );
}
