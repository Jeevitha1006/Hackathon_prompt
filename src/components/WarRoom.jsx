import { useEffect, useRef } from 'react';
import {
  AlertOctagon,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Flame,
  RefreshCw,
  ArrowRight,
  XCircle,
} from 'lucide-react';
import { formatDisplayDate, formatINR, getResolvedEventLabel } from '../lib/constants';

const AGENT_CONFIG = [
  {
    key: 'mastermind',
    name: 'Mastermind',
    subtitle: 'Task Architect',
    icon: BrainCircuit,
    border: 'border-violet-500/40',
    glow: 'shadow-violet-950/50',
    badgeBg: 'bg-violet-500/15 text-violet-200 border-violet-500/35',
    iconBg: 'bg-violet-500/20 text-violet-300',
    dot: 'bg-violet-400',
  },
  {
    key: 'workhorse',
    name: 'Workhorse',
    subtitle: 'Plan Executor',
    icon: Cpu,
    border: 'border-cyan-500/40',
    glow: 'shadow-cyan-950/50',
    badgeBg: 'bg-cyan-500/15 text-cyan-200 border-cyan-500/35',
    iconBg: 'bg-cyan-500/20 text-cyan-300',
    dot: 'bg-cyan-400',
  },
  {
    key: 'devil',
    name: "Devil's Advocate",
    subtitle: 'Skeptical Auditor',
    icon: Flame,
    border: 'border-orange-500/45',
    glow: 'shadow-orange-950/50',
    badgeBg: 'bg-orange-500/15 text-orange-200 border-orange-500/35',
    iconBg: 'bg-orange-500/20 text-orange-300',
    dot: 'bg-orange-400',
  },
];

const STATUS_STYLES = {
  idle: { label: 'Waiting', cls: 'bg-slate-800 text-slate-400 border-slate-700' },
  working: { label: 'Active', cls: 'bg-violet-500/20 text-violet-200 border-violet-400/50' },
  done: { label: 'Verified', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
  rejected: { label: 'Sent Back', cls: 'bg-orange-500/20 text-orange-200 border-orange-500/50' },
};

const LOG_BUBBLE_STYLES = {
  mastermind: 'border-violet-500/35 bg-violet-500/10',
  workhorse: 'border-cyan-500/35 bg-cyan-500/10',
  devil: 'border-orange-500/35 bg-orange-500/10',
};

export default function WarRoom({
  eventInput,
  round,
  agentStates,
  logs,
  checks,
  revisionBanner,
  isRunning,
  error,
  hasResult,
  onRetry,
  onViewResults,
}) {
  const eventLabel = getResolvedEventLabel(eventInput);
  const activeAgent = Object.entries(agentStates).find(([, s]) => s.status === 'working')?.[0];
  const logContainerRef = useRef(null);

  useEffect(() => {
    const el = logContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [logs.length]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Status Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between animate-fade-up">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/35 bg-violet-500/15 px-3 py-0.5 text-xs font-semibold text-violet-200">
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              Round {round} of max 3
            </span>
            <span className="text-xs text-slate-400">
              {eventLabel} &middot; {formatDisplayDate(eventInput.date)} &middot;{' '}
              {formatINR(eventInput.budgetINR)} &middot; {eventInput.guests} guests
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-white sm:text-3xl">
            Tri-Agent War Room
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {hasResult && !isRunning && (
            <button
              type="button"
              onClick={onViewResults}
              className="btn-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Open Event Plan
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Animated Revision Alert Banner */}
      {revisionBanner && (
        <div
          key={revisionBanner.key}
          role="status"
          aria-live="polite"
          className="animate-revision-shake mb-5 flex items-start gap-3 rounded-2xl border border-orange-500/50 bg-gradient-to-r from-orange-500/20 via-rose-500/15 to-transparent p-4 text-sm text-orange-100"
        >
          <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-orange-400" aria-hidden="true" />
          <div>
            <div className="font-display font-semibold text-orange-200">
              Sent Back for Revision (Round {revisionBanner.targetRound})
            </div>
            <p className="mt-0.5 text-xs text-orange-100/90">
              Devil&apos;s Advocate rejected the draft due to:{' '}
              {revisionBanner.issues.map((i) => i.title).join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* Friendly Error + Retry */}
      {error && (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-3 rounded-2xl border border-rose-500/50 bg-rose-500/10 p-4 text-sm text-rose-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div>
              <strong className="font-semibold">War Room interrupted</strong>
              <p className="text-xs text-rose-200/90">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/25 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500/40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry War Room
          </button>
        </div>
      )}

      {/* Three Agent Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {AGENT_CONFIG.map((cfg) => {
          const Icon = cfg.icon;
          const st = agentStates[cfg.key] || { status: 'idle', note: 'Standing by' };
          const pill = STATUS_STYLES[st.status] || STATUS_STYLES.idle;
          const isWorking = st.status === 'working';

          return (
            <div
              key={cfg.key}
              className={`glass-card rounded-2xl border p-5 transition ${cfg.border} ${
                isWorking ? 'animate-pulse-ring' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${cfg.iconBg}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-white">{cfg.name}</h2>
                    <p className="text-xs text-slate-400">{cfg.subtitle}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pill.cls}`}
                >
                  {isWorking && (
                    <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot} animate-ping`} />
                  )}
                  {pill.label}
                </span>
              </div>
              <p className="mt-3 min-h-[32px] text-xs leading-relaxed text-slate-300">
                {st.note}
              </p>
            </div>
          );
        })}
      </div>

      {/* Live Conversation Log + Deterministic Validators */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Chat-Style Log */}
        <div className="glass-card rounded-2xl p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Live Agent Transcript
            </h2>
            {isRunning && (
              <span className="inline-flex items-center gap-1.5 text-xs text-cyan-300">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="ml-1">
                  {activeAgent === 'devil'
                    ? "Devil's Advocate auditing"
                    : activeAgent === 'workhorse'
                    ? 'Workhorse drafting'
                    : 'Mastermind planning'}
                </span>
              </span>
            )}
          </div>

          <div
            ref={logContainerRef}
            className="space-y-3 max-h-[380px] overflow-y-auto pr-1"
            aria-live="polite"
            aria-relevant="additions"
          >
            {logs.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">
                Initializing Mastermind, Workhorse, and Devil&apos;s Advocate...
              </p>
            )}
            {logs.map((entry) => (
              <div
                key={entry.id}
                className={`animate-fade-up rounded-xl border p-3.5 text-xs ${
                  entry.isRejection
                    ? 'border-orange-500/60 bg-orange-500/15 text-orange-100'
                    : LOG_BUBBLE_STYLES[entry.agent] || 'border-slate-800 bg-slate-900/60'
                }`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold uppercase tracking-wider text-white">
                    {entry.agent === 'devil' ? "Devil's Advocate" : entry.agent} &middot; Round{' '}
                    {entry.round}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{entry.timestamp}</span>
                </div>
                <p className="leading-relaxed text-slate-200">{entry.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Live Deterministic Validator Rows */}
        <div className="glass-card rounded-2xl p-5 lg:col-span-5">
          <h2 className="mb-3 font-display text-base font-semibold text-white">
            Live Guardrail Validators
          </h2>
          {checks.length === 0 ? (
            <div className="space-y-2">
              {[
                'All plan sections populated',
                'Budget sums to 100% & exact INR',
                'Contingency reserve >= 5%',
                'No schedule overlaps',
                'Checklist deadlines within window',
                'Cost per guest plausible',
                'Catering share sensible',
              ].map((label) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-xl border border-slate-800/70 bg-slate-900/40 px-3 py-2 text-xs text-slate-400"
                >
                  <span>{label}</span>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500">
                    Pending
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <ul className="space-y-2">
              {checks.map((chk) => (
                <li
                  key={chk.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                    chk.passed
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {chk.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                    )}
                    <span className="truncate">{chk.label}</span>
                  </div>
                  {chk.meta && (
                    <span className="shrink-0 font-mono text-[10px] opacity-85">{chk.meta}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
