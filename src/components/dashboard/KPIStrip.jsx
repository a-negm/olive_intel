// Four KPI cards: IMF benchmark price, Jaén extra virgin, world production, Spain production.
// All values come from src/data/market.js; percentage changes are computed there.

import { LineChart, Line, ResponsiveContainer, YAxis } from 'recharts';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  IMF_PRICE, imfLatest, JAEN_WEEKLY, jaenLatest, PRODUCTION, production,
  CROP_YEARS, formatPct, formatMonth, formatDay, millionsText,
} from '@/data/market';

// ─── Colours ──────────────────────────────────────────────────────────────────
// Red/green only for prices. Production uses neutral colours: higher output is not "good news"
// for prices, so green would be misleading.

const TONE = {
  priceUp:   { text: 'text-green-400', stroke: '#4ade80' },
  priceDown: { text: 'text-red-400',   stroke: '#f87171' },
  neutral:   { text: 'text-zinc-300',  stroke: '#a1a1aa' },
};

const spark = (values) => values.map((v, i) => ({ i, v }));

function priceTone(pct) {
  if (pct === null || pct === 0) return TONE.neutral;
  return pct > 0 ? TONE.priceUp : TONE.priceDown;
}

function arrow(pct) {
  if (pct === null || pct === 0) return '';
  return pct > 0 ? '↑ ' : '↓ ';
}

function weekLabel(from, to) {
  const [, , d1] = from.split('-').map(Number);
  const mon1 = formatDay(from).split(' ')[1];
  return `Week of ${d1} ${mon1} to ${formatDay(to)}`;
}

function millions(kt) {
  return `${millionsText(kt)}M`;
}

// ─── Card data (derived from the data module) ─────────────────────────────────

function buildCards() {
  const imf = imfLatest();
  const jaen = jaenLatest();
  const cur = PRODUCTION.currentYear;
  const prior = PRODUCTION.priorYear;
  const curStatus = CROP_YEARS.find((c) => c.id === cur)?.status;
  const priorStatus = CROP_YEARS.find((c) => c.id === prior)?.status;
  const spainPct = (() => {
    const a = production('spain', prior);
    const b = production('spain', cur);
    return a && b ? ((b - a) / a) * 100 : null;
  })();
  const yearIds = CROP_YEARS.map((c) => c.id);

  return [
    {
      id: 'imf-price',
      label: IMF_PRICE.label,
      value: `$${Math.round(imf.value).toLocaleString('en-US')}`,
      unit: '/t',
      delta: formatPct(imf.yoyPct),
      deltaArrow: arrow(imf.yoyPct),
      deltaContext: imf.yearAgoMonth ? `vs ${formatMonth(imf.yearAgoMonth)}` : null,
      period: `${formatMonth(imf.month)}, monthly`,
      tone: priceTone(imf.yoyPct),
      // Same 13 months the year-on-year change compares (e.g. Oct 2025 to Oct 2026).
      sparkData: spark(
        IMF_PRICE.series
          .filter(([m]) => !imf.yearAgoMonth || m >= imf.yearAgoMonth)
          .map(([, v]) => v),
      ),
      source: { name: 'IMF via FRED', url: IMF_PRICE.source.url },
    },
    {
      id: 'jaen-evoo',
      label: 'Jaén extra virgin',
      value: `€${jaen.extraVirginEurPerKg.toFixed(2)}`,
      unit: '/kg',
      delta: formatPct(jaen.extraVirginWowPct),
      deltaArrow: arrow(jaen.extraVirginWowPct),
      deltaContext: 'vs prior week',
      period: weekLabel(jaen.weekFrom, jaen.weekTo),
      note: 'Bulk price at origin',
      tone: priceTone(jaen.extraVirginWowPct),
      sparkData: spark(JAEN_WEEKLY.weeks.map((w) => w[2])),
      source: { name: 'European Commission', url: JAEN_WEEKLY.source.url },
    },
    {
      id: 'world-production',
      label: 'World production',
      value: millions(production('world', cur)),
      unit: 't',
      delta: null,
      note: PRODUCTION.worldGrowthNote,
      period: `${cur} ${curStatus}`,
      tone: TONE.neutral,
      sparkData: spark(yearIds.map((y) => production('world', y))),
      source: { name: 'International Olive Council', url: PRODUCTION.source.url },
    },
    {
      id: 'spain-production',
      label: 'Spain production',
      value: millions(production('spain', cur)),
      unit: 't',
      delta: formatPct(spainPct),
      deltaArrow: '',
      deltaContext: `vs ${prior} ${priorStatus}`,
      period: `${cur} ${curStatus}`,
      tone: TONE.neutral,
      sparkData: spark(yearIds.map((y) => production('spain', y))),
      source: { name: 'International Olive Council', url: PRODUCTION.source.url },
    },
  ];
}

// ─── Sparkline ────────────────────────────────────────────────────────────────

// Sparklines have no axis and only show shape, so each is scaled to its own min and max
// with a little padding. Otherwise small moves on large values look flat.
function sparkDomain(data) {
  const vals = data.map((d) => d.v);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pad = (max - min) * 0.12 || Math.abs(max) * 0.05 || 1;
  return [min - pad, max + pad];
}

function Sparkline({ data, stroke }) {
  return (
    <ResponsiveContainer width="100%" height={40}>
      <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
        <YAxis hide domain={sparkDomain(data)} />
        <Line type="monotone" dataKey="v" stroke={stroke} strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ─── Card ─────────────────────────────────────────────────────────────────────
// Fixed-height sections keep the header, value, notes, sparkline and source link at the same
// vertical position on every card, whatever the text length.

function KPICard({ card }) {
  return (
    <Card className="h-full bg-zinc-900 border border-zinc-800 ring-0 gap-0 py-0 rounded-xl overflow-hidden flex flex-col">
      <CardHeader className="px-4 pt-4 pb-0">
        <div className="h-8 flex items-start justify-between gap-2">
          <span className="text-[11px] font-mono tracking-wide text-zinc-500 uppercase leading-tight line-clamp-2">
            {card.label}
          </span>
          {card.delta && (
            <span className={`text-[11px] font-mono font-medium ${card.tone.text} whitespace-nowrap`}>
              {card.deltaArrow}{card.delta}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="px-4 pt-1 pb-0 flex flex-col">
        <div className="h-7 flex items-baseline gap-1">
          <span className="text-2xl font-semibold text-zinc-100 leading-none tracking-tight">{card.value}</span>
          {card.unit && <span className="text-sm text-zinc-500 leading-none">{card.unit}</span>}
        </div>
        <div className="h-16 flex flex-col gap-0.5 overflow-hidden">
          <p className="text-[10px] text-zinc-500 leading-tight">{card.period}</p>
          {card.delta && card.deltaContext && (
            <p className="text-[10px] text-zinc-600 leading-tight">Change {card.deltaContext}</p>
          )}
          {card.note && <p className="text-[10px] text-zinc-500 leading-tight">{card.note}</p>}
        </div>
      </CardContent>

      <div className="h-11 px-2 pt-1">
        <Sparkline data={card.sparkData} stroke={card.tone.stroke} />
      </div>

      <div className="mt-auto px-4 pb-3 pt-1">
        <a
          href={card.source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-zinc-500 hover:text-zinc-300 underline decoration-zinc-700 underline-offset-2"
        >
          Source: {card.source.name}
        </a>
      </div>
    </Card>
  );
}

// ─── Strip ────────────────────────────────────────────────────────────────────
// The directional outlook lives only in OutlookPanel (one source, from /api/outlook).

export default function KPIStrip() {
  const cards = buildCards();
  return (
    <div className="w-full px-3 md:px-6 py-4 flex flex-col gap-2">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map((card) => <KPICard key={card.id} card={card} />)}
      </div>
      <p className="text-[11px] text-zinc-500 leading-snug">{IMF_PRICE.explanation}</p>
    </div>
  );
}
