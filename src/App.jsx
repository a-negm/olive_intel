// Root app shell — composes the dashboard and grove calculator sections

import Ticker from '@/components/dashboard/Ticker';
import KPIStrip from '@/components/dashboard/KPIStrip';
import PriceChart from '@/components/dashboard/PriceChart';
import ProductionChart from '@/components/dashboard/ProductionChart';
import OutlookPanel from '@/components/dashboard/OutlookPanel';
import GroveCalculator from '@/components/grove/GroveCalculator';

export default function App() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">

      {/* Row 1 — Ticker */}
      <Ticker />

      {/* Page header */}
      <header className="w-full bg-zinc-900 border-b border-zinc-800 px-3 md:px-6 py-4 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">Olive Intel</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Olive oil prices, production and market signals from primary sources, a reviewed market outlook and a grove calculator.
          </p>
        </div>
        <a
          href="https://github.com/a-negm/olive_intel"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 whitespace-nowrap text-zinc-400 text-xs font-mono hover:text-zinc-200 transition-colors"
        >
          View source ↗
        </a>
      </header>

      {/* Row 2 — Claude outlook panel */}
      <div className="px-3 md:px-6 mt-4">
        <OutlookPanel />
      </div>

      {/* Row 3 — KPI strip */}
      <KPIStrip />

      {/* Row 4 — Price history full-width on mobile, 2/3 + 1/3 on desktop */}
      <div className="px-3 md:px-6 pb-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2"><PriceChart /></div>
        <div className="hidden md:block md:col-span-1"><ProductionChart /></div>
      </div>

      {/* Divider */}
      <div className="mx-3 md:mx-6 mb-8 border-t border-zinc-800" />

      {/* Row 5 — Grove Calculator */}
      <GroveCalculator />

    </div>
  );
}
