// Scrolling ticker of macro market events with stored editorial impact tags (no AI calls on page load)

import { Badge } from '@/components/ui/badge';

// ─── Events with stored editorial tags ───────────────────────────────────────
// Tags are written by hand, not generated per visit. These events are still
// being re-verified against sources (dates and links are added in a later change).

const EVENTS = [
  {
    id: 1,
    text: 'Brent crude +8% over three weeks on Middle East supply disruption fears',
    tag: 'BEARISH MARGIN',
    explanation: 'Higher energy costs squeeze producer margins',
  },
  {
    id: 2,
    text: 'Spain 2025/26 olive harvest forecast revised up +31% vs prior year (IOC November update)',
    tag: 'BEARISH PRICE',
    explanation: 'Major supply recovery drives prices lower',
  },
  {
    id: 3,
    text: 'Strait of Hormuz transit insurance premiums rise following tanker incidents',
    tag: 'BEARISH MARGIN',
    explanation: 'Logistics cost spike hits export margins',
  },
];

// ─── Style map ────────────────────────────────────────────────────────────────

const TAG_STYLES = {
  'BEARISH PRICE':  'bg-red-500/15 text-red-400 border border-red-500/30',
  'BULLISH PRICE':  'bg-green-500/15 text-green-400 border border-green-500/30',
  'BEARISH MARGIN': 'bg-orange-500/15 text-orange-400 border border-orange-500/30',
  'WATCH':          'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  'NEUTRAL':        'bg-zinc-700/40 text-zinc-400 border border-zinc-600/30',
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function Ticker() {
  return (
    <div className="relative w-full bg-zinc-950 border-b border-zinc-800 overflow-hidden">
      <div className="flex items-stretch h-11">

        {/* ── Sticky label ── */}
        <div className="flex-none flex items-center px-4 gap-2 border-r border-zinc-800 bg-zinc-950 z-10">
          <span className="block w-1.5 h-1.5 rounded-full bg-zinc-500" />
          <span className="text-zinc-400 font-mono text-xs md:text-[10px] font-semibold tracking-[0.18em] uppercase whitespace-nowrap">
            Market Signals
          </span>
        </div>

        {/* ── Scrolling strip ── */}
        <div className="overflow-hidden flex-1 flex items-center cursor-default">
          <div className="ticker-track flex items-center whitespace-nowrap">
            <TickerItems events={EVENTS} />
            {/* Duplicate for seamless loop */}
            <TickerItems events={EVENTS} aria-hidden="true" />
          </div>
        </div>

      </div>
    </div>
  );
}

// ─── Event items (rendered twice for seamless loop) ──────────────────────────

function TickerItems({ events, ...rest }) {
  return (
    <span className="inline-flex items-center" {...rest}>
      {events.map((event) => (
        <TickerEvent key={event.id} event={event} />
      ))}
    </span>
  );
}

function TickerEvent({ event }) {
  const tagStyle = TAG_STYLES[event.tag] ?? TAG_STYLES['NEUTRAL'];

  return (
    <span className="inline-flex items-center gap-2.5 px-5">
      {/* Separator diamond */}
      <span className="text-zinc-700 text-[10px] select-none">◆</span>

      {/* Event text */}
      <span className="text-zinc-300 text-sm leading-none">{event.text}</span>

      {/* Editorial impact tag */}
      <Badge className={`font-mono text-[10px] tracking-wide ${tagStyle}`} title="Editorial tag">
        {event.tag}
      </Badge>

      {/* Editorial explanation */}
      {event.explanation && (
        <span className="text-zinc-500 text-xs italic leading-none">
          {event.explanation}
        </span>
      )}
    </span>
  );
}
