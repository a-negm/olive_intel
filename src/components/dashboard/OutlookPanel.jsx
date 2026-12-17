// Claude market outlook panel. Reads the stored outlook from GET /api/outlook; the browser never
// calls Claude. Drivers and risks link to the data points (and sources) they rely on.

import { useEffect, useState } from 'react';
import { formatDay } from '@/data/market';

const DIRECTION_STYLES = {
  BEARISH: 'bg-down-fill/15 text-down border border-down-fill/30',
  BULLISH: 'bg-up-fill/15 text-up border border-up-fill/30',
  NEUTRAL: 'bg-raised text-body border border-line',
};

const UNAVAILABLE_MESSAGE = 'The market outlook is being rebuilt on the sourced data shown on this page.';

const isoDay = (iso) => (iso ? formatDay(String(iso).slice(0, 10)) : null);

// ─── States ───────────────────────────────────────────────────────────────────

function LoadingState() {
  return (
    <div className="flex flex-col gap-3 p-6" aria-busy="true">
      <div className="h-8 w-32 rounded-md bg-raised animate-pulse" />
      <div className="h-4 w-full max-w-xl rounded-md bg-raised animate-pulse" />
      <div className="h-4 w-5/6 max-w-lg rounded-md bg-raised animate-pulse" />
    </div>
  );
}

function NoteState({ message }) {
  return (
    <div className="flex items-center gap-3 px-6 py-8">
      <span className="text-[10px] font-mono uppercase tracking-wide px-2 py-0.5 rounded border border-control text-quiet">
        Being updated
      </span>
      <p className="text-quiet text-sm">{message}</p>
    </div>
  );
}

function Evidence({ items }) {
  if (!items?.length) return null;
  return (
    <span className="flex flex-wrap gap-x-2 gap-y-0.5 mt-1">
      {items.map((e) => (
        <a
          key={e.id}
          href={e.source_url}
          target="_blank"
          rel="noopener noreferrer"
          title={`${e.label}: ${e.value} (${e.period}). Source: ${e.source_name}`}
          className="text-[10px] font-mono text-faint hover:text-body underline decoration-control underline-offset-2"
        >
          {e.label}, {e.period}
        </a>
      ))}
    </span>
  );
}

function SignalList({ title, items, dotClass }) {
  if (!items?.length) return null;
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[11px] font-mono text-faint uppercase tracking-wide">{title}</span>
      <ul className="flex flex-col gap-3">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className={`mt-1.5 block w-1.5 h-1.5 rounded-full flex-none ${dotClass}`} />
            <span className="flex flex-col">
              <span className="text-body text-sm leading-snug">{item.text}</span>
              <Evidence items={item.evidence} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OutlookContent({ data }) {
  const [expanded, setExpanded] = useState(false);
  const o = data.outlook;
  const badge = DIRECTION_STYLES[o.direction] ?? DIRECTION_STYLES.NEUTRAL;

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6">
      {data.status === 'stale' && (
        <p className="text-[11px] text-brand border border-brand-fill/30 bg-brand-fill/5 rounded-md px-3 py-2">
          {data.message ?? 'This outlook is not based on the latest data.'} Written on {isoDay(data.generated_at)}.
        </p>
      )}

      {/* Always visible: direction, confidence, summary */}
      <div className="flex items-center gap-4 flex-wrap">
        <span className={`px-4 py-1.5 rounded-lg border font-mono text-xl font-bold tracking-widest ${badge}`}>
          {o.direction}
        </span>
        <span className="text-xs font-mono text-quiet uppercase tracking-wide">
          Confidence: {o.confidence}
        </span>
      </div>
      <p className="text-ink text-sm leading-relaxed max-w-3xl">{o.summary}</p>

      {/* Mobile toggle */}
      <button
        className="md:hidden self-start text-xs font-mono text-quiet hover:text-ink border border-control rounded px-3 py-1.5 transition-colors"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
      >
        {expanded ? 'Hide drivers and risks' : 'Show drivers and risks'}
      </button>

      {/* Drivers and risks: always on desktop, toggled on mobile */}
      <div className={`${expanded ? 'grid' : 'hidden'} md:grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-line pt-5`}>
        <SignalList title="Key drivers" items={o.key_drivers} dotClass="bg-faint" />
        <SignalList title="Key risks to this call" items={o.key_risks} dotClass="bg-brand-fill/60" />
      </div>

      <p className="text-[10px] text-faint">
        Written by {data.model_label ?? 'Claude'}{data.edited_by ? `, edited by ${data.edited_by}` : ''} on {isoDay(data.generated_at)}, using data up to {isoDay(data.data_as_of)}.
        {' '}A directional reading of the data on this page, not a price forecast or trading advice.
      </p>
    </div>
  );
}

// ─── Panel ────────────────────────────────────────────────────────────────────

// When the API says an outlook is being written, check again a few times.
const RECHECK_DELAY_MS = 8000;
const MAX_RECHECKS = 3;

export default function OutlookPanel() {
  const [state, setState] = useState({ phase: 'loading', data: null });

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    const load = (attempt) => {
      fetch('/api/outlook', { headers: { Accept: 'application/json' } })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null)
        .then((data) => {
          if (cancelled) return;
          setState({ phase: 'done', data });
          if (data?.generating && attempt < MAX_RECHECKS) {
            timer = setTimeout(() => load(attempt + 1), RECHECK_DELAY_MS);
          }
        });
    };

    load(0);
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, []);

  const { phase, data } = state;
  const hasOutlook = data && (data.status === 'ok' || data.status === 'stale') && data.outlook;

  return (
    <div className="bg-surface border border-line rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-line">
        <div className="flex items-center gap-2.5">
          <span className="block w-2 h-2 rounded-full bg-brand-fill" />
          <span className="text-brand font-mono text-xs font-semibold tracking-[0.15em] uppercase">
            Claude Market Outlook
          </span>
        </div>
      </div>

      {phase === 'loading' && <LoadingState />}
      {phase === 'done' && hasOutlook && <OutlookContent data={data} />}
      {phase === 'done' && !hasOutlook && <NoteState message={data?.message ?? UNAVAILABLE_MESSAGE} />}
    </div>
  );
}
