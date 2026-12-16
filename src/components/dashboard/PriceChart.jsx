// IMF benchmark olive oil price, monthly, Jan 2018 to latest (FRED POLVOILUSDM).
// Markers are computed from sourced data: Spain's harvest (IOC balances) and the series peak.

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
  { month: '2022-10', label: `Spain 22/23: ${kt(production('spain', '2022/23'))} kt`, position: 'insideTopLeft' },
  { month: peak.month, label: `Peak: $${kt(peak.price)}`, position: 'insideTopLeft' },
  { month: '2024-10', label: `Spain 24/25: ${kt(production('spain', '2024/25'))} kt`, position: 'insideTopRight' },
];

const Y_MAX = Math.ceil(peak.price / 2000) * 2000; // 12,000 for the current series

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 shadow-xl">
      <p className="text-zinc-400 text-[11px] font-mono mb-1">{formatMonth(label)}</p>
      <p className="text-amber-400 text-sm font-semibold">
        ${Math.round(payload[0].value).toLocaleString('en-US')}
        <span className="text-zinc-500 font-normal">/t</span>
      </p>
    </div>
  );
}

export default function PriceChart() {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">{IMF_PRICE.label}</h2>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            Extra virgin, ex-tanker U.K. · USD per tonne · {formatMonth(FIRST)} to {formatMonth(LAST)}
          </p>
        </div>
        <span className="text-[10px] font-mono text-zinc-600 uppercase tracking-wide">Monthly</span>
      </div>

      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={DATA} margin={{ top: 16, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid vertical={false} stroke="#27272a" strokeDasharray="3 3" />
          <XAxis
            dataKey="month"
            ticks={DATA.filter((d) => d.month.endsWith('-01')).map((d) => d.month)}
            tickFormatter={(m) => `'${m.slice(2, 4)}`}
            tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }}
            axisLine={{ stroke: '#3f3f46' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => `$${v / 1000}k`}
            tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }}
            axisLine={false} tickLine={false} width={40}
            domain={[0, Y_MAX]} ticks={Array.from({ length: Y_MAX / 2000 + 1 }, (_, i) => i * 2000)}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#52525b', strokeWidth: 1 }} />
          {MARKERS.map((m) => (
            <ReferenceLine key={m.month} x={m.month} stroke="#52525b" strokeDasharray="4 3" strokeWidth={1}>
              <Label value={m.label} position={m.position} fill="#a1a1aa" fontSize={10} fontFamily="monospace" offset={6} />
            </ReferenceLine>
          ))}
          <Line type="monotone" dataKey="price" stroke="#f59e0b" strokeWidth={2} dot={false}
            activeDot={{ r: 3, fill: '#f59e0b', stroke: '#18181b', strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>

      <div className="flex flex-col gap-1 text-[10px] text-zinc-500 leading-snug">
        <p>
          Nov and Dec 2020 (about $1,390 and $1,313/t) are shown as published by the IMF and look out of line with neighbouring months.
          Markers show Spain&apos;s harvest from IOC balances (crop year starts in October).
        </p>
        <p className="flex flex-wrap gap-x-3">
          <a href={IMF_PRICE.source.url} target="_blank" rel="noopener noreferrer" className="hover:text-zinc-300 underline decoration-zinc-700 underline-offset-2">
            Source: IMF via FRED (POLVOILUSDM), updated {formatDay(IMF_PRICE.source.asOf)}
          </a>
          <a href={PRODUCTION.source.url} target="_blank" rel="noopener noreferrer" className="hover:text-zinc-300 underline decoration-zinc-700 underline-offset-2">
            Markers: International Olive Council
          </a>
        </p>
      </div>
    </div>
  );
}
