// IMF benchmark olive oil price, monthly, Jan 2018 to latest (FRED POLVOILUSDM).
// Markers are computed from sourced data: Spain's harvest (IOC balances) and the series peak.

import { useSyncExternalStore } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ReferenceLine, Label,
} from 'recharts';
import { IMF_PRICE, production, formatMonth, formatDay, PRODUCTION } from '@/data/market';

const DATA = IMF_PRICE.series.map(([month, price]) => ({ month, price }));
const FIRST = DATA[0].month;
const LAST = DATA[DATA.length - 1].month;

const peak = DATA.reduce((a, b) => (b.price > a.price ? b : a));
const kt = (v) => Math.round(v).toLocaleString('en-US');

// Spain's crop year starts in October, so harvest markers sit on October of the first year.
const MARKERS = [
  { month: '2022-10', label: `Spain 22/23: ${kt(production('spain', '2022/23'))} kt` },
  { month: peak.month, label: `Peak: $${kt(peak.price)}` },
  { month: '2024-10', label: `Spain 24/25: ${kt(production('spain', '2024/25'))} kt` },
];

// Wide screens: labels sit to the right of each marker, staggered in the lower part of the
// plot, which is empty from 2022 onward because prices stay above $4k there.
function StaggeredLabel({ viewBox, value, row }) {
  if (!viewBox) return null;
  const y = viewBox.y + viewBox.height - 10 - row * 14;
  return (
    <text x={viewBox.x + 5} y={y} fill="rgb(var(--c-quiet))" fontSize={10} fontFamily="monospace">{value}</text>
  );
}

const Y_MAX = Math.ceil(peak.price / 2000) * 2000; // 12,000 for the current series

// Below Tailwind's sm breakpoint, full marker labels overlap; show numbers plus a legend instead.
const SMALL_QUERY = '(max-width: 639px)';
function subscribe(cb) {
  const mql = window.matchMedia(SMALL_QUERY);
  mql.addEventListener('change', cb);
  return () => mql.removeEventListener('change', cb);
}
function useIsSmallScreen() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(SMALL_QUERY).matches, () => false);
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface border border-control rounded-lg px-3 py-2 shadow-xl">
      <p className="text-quiet text-[11px] font-mono mb-1">{formatMonth(label)}</p>
      <p className="text-brand text-sm font-semibold">
        ${Math.round(payload[0].value).toLocaleString('en-US')}
        <span className="text-faint font-normal">/t</span>
      </p>
    </div>
  );
}

export default function PriceChart() {
  const small = useIsSmallScreen();
  return (
    <div className="bg-surface border border-line rounded-xl p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">{IMF_PRICE.label}</h2>
          <p className="text-[11px] text-faint mt-0.5">
            Extra virgin, ex-tanker U.K. · USD per tonne · {formatMonth(FIRST)} to {formatMonth(LAST)}
          </p>
        </div>
        <span className="text-[10px] font-mono text-faint uppercase tracking-wide">Monthly</span>
      </div>

      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={DATA} margin={{ top: 16, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" />
          <XAxis
            dataKey="month"
            ticks={DATA.filter((d) => d.month.endsWith('-01')).map((d) => d.month)}
            tickFormatter={(m) => `'${m.slice(2, 4)}`}
            tick={{ fill: 'rgb(var(--c-faint))', fontSize: 11, fontFamily: 'monospace' }}
            axisLine={{ stroke: 'rgb(var(--c-control))' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => `$${v / 1000}k`}
            tick={{ fill: 'rgb(var(--c-faint))', fontSize: 11, fontFamily: 'monospace' }}
            axisLine={false} tickLine={false} width={40}
            domain={[0, Y_MAX]} ticks={Array.from({ length: Y_MAX / 2000 + 1 }, (_, i) => i * 2000)}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgb(var(--c-control))', strokeWidth: 1 }} />
          {MARKERS.map((m, i) => (
            <ReferenceLine key={m.month} x={m.month} stroke="rgb(var(--c-control))" strokeDasharray="4 3" strokeWidth={1}>
              {small ? (
                <Label value={String(i + 1)} position="top" fill="rgb(var(--c-quiet))" fontSize={10} fontFamily="monospace" offset={4} />
              ) : (
                <Label content={<StaggeredLabel row={MARKERS.length - 1 - i} />} value={m.label} />
              )}
            </ReferenceLine>
          ))}
          <Line type="monotone" dataKey="price" stroke="rgb(var(--c-brand-fill))" strokeWidth={2} dot={false}
            activeDot={{ r: 3, fill: 'rgb(var(--c-brand-fill))', stroke: 'rgb(var(--c-surface))', strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>

      <div className="flex flex-col gap-1 text-[10px] text-faint leading-snug">
        {small && (
          <ol className="flex flex-col gap-0.5 font-mono text-quiet">
            {MARKERS.map((m, i) => (
              <li key={m.month}>{i + 1}. {formatMonth(m.month)}: {m.label}</li>
            ))}
          </ol>
        )}
        <p>
          Nov and Dec 2020 (about $1,390 and $1,313/t) are shown as published by the IMF and look out of line with neighbouring months.
          Markers show Spain&apos;s harvest from IOC balances (crop year starts in October).
        </p>
        <p className="flex flex-wrap gap-x-3">
          <a href={IMF_PRICE.source.url} target="_blank" rel="noopener noreferrer" className="hover:text-body underline decoration-control underline-offset-2">
            Source: IMF via FRED (POLVOILUSDM), updated {formatDay(IMF_PRICE.source.asOf)}
          </a>
          <a href={PRODUCTION.source.url} target="_blank" rel="noopener noreferrer" className="hover:text-body underline decoration-control underline-offset-2">
            Markers: International Olive Council
          </a>
        </p>
      </div>
    </div>
  );
}
