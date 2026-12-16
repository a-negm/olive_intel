// Grove calculator section (Spiros persona). Temporarily replaced by a note while the
// yield and revenue maths is rebuilt as a tested module with sourced assumptions.

export default function GroveCalculator() {
  return (
    <div className="px-3 md:px-6 pb-10">
      {/* Section header */}
      <div className="flex items-center gap-3 mb-6">
        <span className="block w-2 h-2 rounded-full bg-amber-500" />
        <span className="text-amber-500 font-mono text-xs font-semibold tracking-[0.15em] uppercase">
          Grove Calculator · Spiros Mode
        </span>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-8">
          <span className="text-[10px] font-mono uppercase tracking-wide px-2 py-0.5 rounded border border-zinc-700 text-zinc-400">
            Being updated
          </span>
          <p className="text-zinc-400 text-sm">
            The grove calculator is being rebuilt so that olive and oil tonnage, prices and revenue are calculated from sourced figures. It will be back shortly.
          </p>
        </div>
      </div>
    </div>
  );
}
