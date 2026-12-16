// Market signals row: dated events from src/data/market.js, each with a source link and a
// hand-written (editorial) impact tag. Scrolls only when there are enough events; otherwise
// shows a static "Latest signals" row. No AI calls on page load.

import { Badge } from '@/components/ui/badge';
import { SIGNALS, formatDay } from '@/data/market';

const MIN_EVENTS_TO_SCROLL = 3;

const TAG_STYLES = {
  'BEARISH PRICE':  'bg-red-500/15 text-red-400 border border-red-500/30',
  'BULLISH PRICE':  'bg-green-500/15 text-green-400 border border-green-500/30',
  'BEARISH MARGIN': 'bg-orange-500/15 text-orange-400 border border-orange-500/30',
  'WATCH':          'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  'NEUTRAL':        'bg-zinc-700/40 text-zinc-400 border border-zinc-600/30',
};

export default function Ticker() {
  const scrolling = SIGNALS.length >= MIN_EVENTS_TO_SCROLL;

  return (
    <div className="relative w-full bg-zinc-950 border-b border-zinc-800 overflow-hidden">
      <div className="flex items-stretch min-h-11">

        {/* ── Sticky label ── */}
        <div className="flex-none flex items-center px-4 gap-2 border-r border-zinc-800 bg-zinc-950 z-10">
          <span className="block w-1.5 h-1.5 rounded-full bg-zinc-500" />
          <span className="text-zinc-400 font-mono text-xs md:text-[10px] font-semibold tracking-[0.18em] uppercase whitespace-nowrap">
            {scrolling ? 'Market Signals' : 'Latest Signals'}
          </span>
        </div>

        {scrolling ? (
          <div className="overflow-hidden flex-1 flex items-center cursor-default">
            <div className="ticker-track flex items-center whitespace-nowrap">
              <SignalItems events={SIGNALS} />
              {/* Duplicate for seamless loop */}
              <SignalItems events={SIGNALS} aria-hidden="true" />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-wrap items-center gap-y-1 py-2">
            <SignalItems events={SIGNALS} wrap />
          </div>
        )}

      </div>
    </div>
  );
}

function SignalItems({ events, wrap = false, ...rest }) {
  return (
    <span className={`inline-flex items-center ${wrap ? 'flex-wrap gap-y-1' : ''}`} {...rest}>
      {events.map((event) => (
        <SignalEvent key={event.id} event={event} wrap={wrap} />
      ))}
    </span>
  );
}

function SignalEvent({ event, wrap }) {
  const tagStyle = TAG_STYLES[event.tag] ?? TAG_STYLES['NEUTRAL'];

  return (
    <span className={`inline-flex items-center gap-x-2.5 gap-y-1 px-5 ${wrap ? 'flex-wrap' : 'whitespace-nowrap'}`}>
      <span className="text-zinc-500 text-[11px] font-mono whitespace-nowrap">{formatDay(event.date)}</span>
      <span className="text-zinc-300 text-sm leading-none">{event.text}</span>
      <Badge className={`font-mono text-[10px] tracking-wide ${tagStyle}`} title="Editorial tag">
        {event.tag}
      </Badge>
      {event.explanation && (
        <span className="text-zinc-500 text-xs italic leading-none">{event.explanation}</span>
      )}
      <a
        href={event.source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[11px] text-zinc-500 hover:text-zinc-300 underline decoration-zinc-700 underline-offset-2 whitespace-nowrap"
      >
        {event.source.name}
      </a>
    </span>
  );
}
