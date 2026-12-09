import { Sparkles, RotateCcw, ShieldAlert, ArrowLeft } from 'lucide-react';

export default function Navbar({
  view,
  onNavigateInput,
  onNavigateResults,
  hasResults,
  isDemoMode,
  isExampleMode,
  savedPlanExists,
  onLoadSavedPlan,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#0B0F1A]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onNavigateInput}
          className="group flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded-xl"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/25 via-slate-900 to-cyan-500/25 border border-violet-500/35 shadow-lg shadow-violet-950/30">
            <svg
              viewBox="0 0 36 36"
              className="h-6 w-6"
              aria-hidden="true"
              fill="none"
            >
              <circle cx="18" cy="9" r="3.5" fill="#A78BFA" />
              <circle cx="9.5" cy="24.5" r="3.5" fill="#22D3EE" />
              <circle cx="26.5" cy="24.5" r="3.5" fill="#FB923C" />
              <path
                d="M16.2 12.2L11.3 21.3M19.8 12.2L24.7 21.3M13 24.5H23"
                stroke="url(#triGrad)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <defs>
                <linearGradient id="triGrad" x1="8" y1="9" x2="28" y2="26" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#A78BFA" />
                  <stop offset="0.5" stopColor="#22D3EE" />
                  <stop offset="1" stopColor="#FB923C" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
                Event Manager <span className="gradient-text">AI</span>
              </span>
              {isDemoMode && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Demo mode
                </span>
              )}
              {!isDemoMode && isExampleMode && (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Sample plan
                </span>
              )}
            </div>
            <p className="hidden text-xs text-slate-400 sm:block">
              Mastermind &middot; Workhorse &middot; Devil&apos;s Advocate
            </p>
          </div>
        </button>

        <nav className="flex items-center gap-2" aria-label="Primary navigation">
          {view === 'input' && savedPlanExists && (
            <button
              type="button"
              onClick={onLoadSavedPlan}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-violet-500/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              <RotateCcw className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span className="hidden sm:inline">Restore last plan</span>
              <span className="sm:hidden">Last plan</span>
            </button>
          )}

          {view !== 'input' && (
            <button
              type="button"
              onClick={onNavigateInput}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              New event
            </button>
          )}

          {view === 'warroom' && hasResults && (
            <button
              type="button"
              onClick={onNavigateResults}
              className="btn-gradient rounded-lg px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              View plan
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
