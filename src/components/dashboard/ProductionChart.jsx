// Bar chart of olive oil production by country: current crop year (forecast) vs prior (estimate).
// Values from src/data/market.js (IOC balances). Neutral colours: higher output is not "good" for prices.

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { PRODUCTION, CROP_YEARS, production, pctChange, formatPct, formatDay, millionsText } from '@/data/market';

const CURRENT = PRODUCTION.currentYear;
const PRIOR = PRODUCTION.priorYear;
const statusOf = (id) => CROP_YEARS.find((c) => c.id === id)?.status ?? '';
const CURRENT_LABEL = `${CURRENT} ${statusOf(CURRENT)}`;
const PRIOR_LABEL = `${PRIOR} ${statusOf(PRIOR)}`;

// Million tonnes for display; source values are thousand tonnes.
const DATA = PRODUCTION.chartCountries.map((key) => ({
  region: PRODUCTION.countries[key].label,
  current: production(key, CURRENT) / 1000,
  prior: production(key, PRIOR) / 1000,
}));

const COLOR_CURRENT = 'rgb(var(--c-chart-current))';
const COLOR_PRIOR = 'rgb(var(--c-chart-prior))';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const current = payload.find((p) => p.dataKey === 'current');
  const prior = payload.find((p) => p.dataKey === 'prior');
  const delta = current && prior ? formatPct(pctChange(prior.value, current.value)) : null;
  return (
    <div className="bg-surface border border-control rounded-lg px-3 py-2.5 shadow-xl">
      <p className="text-body text-xs font-semibold mb-2">{label}</p>
      {current && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-[11px] text-faint font-mono">{CURRENT_LABEL}</span>
          <span className="text-ink text-[11px] font-mono font-medium">{millionsText(current.value * 1000)}M t</span>
        </div>
      )}
      {prior && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-[11px] text-faint font-mono">{PRIOR_LABEL}</span>
          <span className="text-quiet text-[11px] font-mono">{millionsText(prior.value * 1000)}M t</span>
        </div>
      )}
      {delta && (
        <p className="text-[11px] font-mono mt-1 pt-1 border-t border-line text-quiet">
          {delta} vs {PRIOR}
        </p>
      )}
    </div>
  );
}

function ChartLegend() {
  return (
    <div className="flex items-center gap-4">
      <div className="flex items-center gap-1.5">
        <span className="block w-2.5 h-2.5 rounded-sm" style={{ background: COLOR_CURRENT }} />
        <span className="text-[10px] font-mono text-faint">{CURRENT_LABEL}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="block w-2.5 h-2.5 rounded-sm" style={{ background: COLOR_PRIOR }} />
        <span className="text-[10px] font-mono text-faint">{PRIOR_LABEL}</span>
      </div>
    </div>
  );
}

export default function ProductionChart() {
  return (
    <div className="bg-surface border border-line rounded-xl p-5 flex flex-col gap-3 h-full">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-sm font-semibold text-ink">Production by Country</h2>
          <p className="text-[11px] text-faint mt-0.5">Olive oil, million tonnes</p>
        </div>
        <ChartLegend />
      </div>

      <ResponsiveContainer width="100%" height={248}>
        <BarChart data={DATA} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap="24%" barGap={3}>
          <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" />
          <XAxis dataKey="region" interval={0} tick={{ fill: 'rgb(var(--c-faint))', fontSize: 10, fontFamily: 'monospace' }} axisLine={{ stroke: 'rgb(var(--c-control))' }} tickLine={false} />
          <YAxis tickFormatter={(v) => (v === 0 ? '0' : v.toFixed(1))} tick={{ fill: 'rgb(var(--c-faint))', fontSize: 11, fontFamily: 'monospace' }} axisLine={false} tickLine={false} width={28} domain={[0, 2]} ticks={[0, 0.5, 1, 1.5, 2]} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(var(--c-raised))' }} />
          <Bar dataKey="prior"   fill={COLOR_PRIOR}   radius={[3, 3, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="current" fill={COLOR_CURRENT} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>

      <a
        href={PRODUCTION.source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[10px] text-faint hover:text-body underline decoration-control underline-offset-2 self-start"
      >
        Source: International Olive Council balances, as of {formatDay(PRODUCTION.source.asOf)}
      </a>
    </div>
  );
}
