import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  History,
  Info,
  ListChecks,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  TODAY_ISO,
  daysUntil,
  formatCompactINR,
  formatDisplayDate,
  formatINR,
  getDeadlineIso,
  getResolvedEventLabel,
} from '../lib/constants';
import { reconcileBudgetAmounts } from '../lib/fallback';
import { downloadIcsFile } from '../lib/calendar';
import {
  BudgetDonutSvg,
  DONUT_PALETTE,
  ProgressRingSvg,
  RiskGaugeSvg,
} from './SvgCharts';

function useCountUp(target, duration = 550) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const num = Number(target) || 0;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVal(num);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(num * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return val;
}

function getPhaseLabel(daysBefore) {
  const d = Number(daysBefore) || 0;
  if (d === 0) return 'Day-Of Execution (T-0)';
  if (d <= 7) return 'Final Week Sprint (T-1 to T-7)';
  if (d <= 30) return 'Mid-Prep & Vendor Lock (T-8 to T-30)';
  return 'Early Strategy & Booking (T-31+)';
}

const PRIORITY_BADGES = {
  high: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
  medium: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  low: 'border-slate-600/40 bg-slate-700/30 text-slate-300',
};

const AGENT_LOG_STYLES = {
  mastermind: 'border-l-violet-400 bg-violet-500/10 text-violet-100',
  workhorse: 'border-l-cyan-400 bg-cyan-500/10 text-cyan-100',
  devil: 'border-l-orange-400 bg-orange-500/10 text-orange-100',
};

export default function ResultsView({
  result,
  checkedTasks,
  onToggleTask,
  onEditInput,
  onOpenWarRoom,
  initialTab = 'schedule',
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [whatIfBudget, setWhatIfBudget] = useState(result.input.budgetINR);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    setWhatIfBudget(result.input.budgetINR);
  }, [result.input.budgetINR]);

  const eventLabel = getResolvedEventLabel(result.input);
  const leadDays = Math.max(0, daysUntil(result.input.date, TODAY_ISO));
  const totalTasks = result.plan.checklist.length;
  const doneCount = useMemo(
    () =>
      result.plan.checklist.reduce(
        (acc, _, idx) => acc + (checkedTasks[idx] ? 1 : 0),
        0
      ),
    [result.plan.checklist, checkedTasks]
  );

  const perGuestCurrent = Math.round(
    (Number(whatIfBudget) || 0) / Math.max(1, Number(result.input.guests) || 1)
  );

  const animatedDays = useCountUp(leadDays);
  const animatedPerGuest = useCountUp(perGuestCurrent);
  const animatedRisk = useCountUp(result.riskScore);

  const recalculatedBudget = useMemo(() => {
    if (Number(whatIfBudget) === Number(result.input.budgetINR)) {
      return result.plan.budget;
    }
    return reconcileBudgetAmounts(result.plan.budget, whatIfBudget);
  }, [result.plan.budget, result.input.budgetINR, whatIfBudget]);

  const sliderStep =
    result.input.budgetINR >= 500000 ? 10000 : result.input.budgetINR >= 100000 ? 5000 : 1000;
  const minSlider = Math.max(5000, Math.round(result.input.budgetINR * 0.5));
  const maxSlider = Math.max(minSlider + sliderStep * 2, Math.round(result.input.budgetINR * 1.75));
  const sliderChanged = Number(whatIfBudget) !== Number(result.input.budgetINR);

  const handleCopySummary = async () => {
    const lines = [
      `${eventLabel} (${formatDisplayDate(result.input.date)}, ${result.input.guests} guests)`,
      `Budget: ${formatINR(whatIfBudget)} (${formatINR(perGuestCurrent)}/guest) | Risk Score: ${result.riskScore}/100`,
      '',
      'SCHEDULE:',
      ...result.plan.schedule.map((s) => `- ${s.start}-${s.end}: ${s.activity} (${s.owner})`),
      '',
      'BUDGET SPLIT:',
      ...recalculatedBudget.map((b) => `- ${b.category}: ${b.percent}% (${formatINR(b.amountINR)})`),
      '',
      'CHECKLIST:',
      ...result.plan.checklist.map(
        (c, i) => `- [${checkedTasks[i] ? 'x' : ' '}] T-${c.daysBeforeEvent}: ${c.task} (${c.owner})`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  const groupedChecklist = useMemo(() => {
    const groups = new Map();
    result.plan.checklist.forEach((item, idx) => {
      const phase = getPhaseLabel(item.daysBeforeEvent);
      if (!groups.has(phase)) groups.set(phase, []);
      groups.get(phase).push({ ...item, idx });
    });
    const order = [
      'Early Strategy & Booking (T-31+)',
      'Mid-Prep & Vendor Lock (T-8 to T-30)',
      'Final Week Sprint (T-1 to T-7)',
      'Day-Of Execution (T-0)',
    ];
    return order
      .filter((k) => groups.has(k))
      .map((k) => ({
        phase: k,
        items: groups.get(k).sort((a, b) => b.daysBeforeEvent - a.daysBeforeEvent),
      }));
  }, [result.plan.checklist]);

  const tabs = [
    { id: 'schedule', label: 'Schedule', icon: Clock, count: result.plan.schedule.length },
    { id: 'budget', label: 'Budget', icon: Wallet, count: recalculatedBudget.length },
    { id: 'checklist', label: 'Checklist', icon: ListChecks, count: `${doneCount}/${totalTasks}` },
    { id: 'risk', label: 'Risk Report', icon: ShieldCheck, count: `${result.riskScore}/100` },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Event Title & Actions */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-fade-up">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-violet-500/35 bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-200">
              {result.rounds} {result.rounds === 1 ? 'Round' : 'Rounds'} Completed
            </span>
            <span className="text-xs text-slate-400">
              {formatDisplayDate(result.input.date)} &middot; {result.input.guests} guests
              {result.input.city ? ` · ${result.input.city}` : ''}
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-white sm:text-3xl">
            {eventLabel} Master Plan
          </h1>
          {result.input.theme && (
            <p className="mt-0.5 text-xs text-cyan-300">Theme: {result.input.theme}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copiedSummary ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
            )}
            {copiedSummary ? 'Copied!' : 'Copy Summary'}
          </button>
          <button
            type="button"
            onClick={() => downloadIcsFile(result.input, result.plan.schedule)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add to Calendar (.ics)
          </button>
          {onOpenWarRoom && (
            <button
              type="button"
              onClick={onOpenWarRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-violet-500/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              <History className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
              War Room Log
            </button>
          )}
          <button
            type="button"
            onClick={onEditInput}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Inputs
          </button>
        </div>
      </div>

      {/* Header 4 KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 animate-fade-up" style={{ animationDelay: '60ms' }}>
        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-400">Days to Event</span>
          <div className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            {animatedDays}
          </div>
          <span className="text-[11px] text-violet-300">{formatDisplayDate(result.input.date)}</span>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-400">Cost per Guest</span>
          <div className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            {formatINR(animatedPerGuest)}
          </div>
          <span className="text-[11px] text-cyan-300">
            Total {formatCompactINR(whatIfBudget)}
            {sliderChanged ? ' (What-If)' : ''}
          </span>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-400">Tasks Done</span>
          <div className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            {doneCount} <span className="text-base font-normal text-slate-400">/ {totalTasks}</span>
          </div>
          <span className="text-[11px] text-emerald-300">
            {totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0}% checklist complete
          </span>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-400">Risk Score</span>
          <div className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            {animatedRisk} <span className="text-base font-normal text-slate-400">/ 100</span>
          </div>
          <span
            className={`text-[11px] ${
              result.riskScore >= 60
                ? 'text-rose-300'
                : result.riskScore >= 30
                ? 'text-amber-300'
                : 'text-emerald-300'
            }`}
          >
            {result.devil?.approved ? 'Devil Approved' : 'Unresolved Risks Flagged'}
          </span>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div
        role="tablist"
        aria-label="Event plan sections"
        className="mb-6 flex gap-2 overflow-x-auto rounded-2xl border border-slate-800/80 bg-slate-900/60 p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 min-w-[120px] items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:text-sm ${
                active
                  ? 'bg-gradient-to-r from-violet-600/80 to-cyan-600/80 text-white shadow-md'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="glass-card rounded-2xl p-5 sm:p-7 animate-fade-up" role="tabpanel">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Run-of-Show Timeline
              </h2>
              <p className="text-xs text-slate-400">
                Zero-overlap schedule verified by Devil&apos;s Advocate
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {result.plan.schedule.length} sequential slots
            </span>
          </div>

          <ol className="relative space-y-4 border-l-2 border-violet-500/30 pl-5 sm:pl-7">
            {result.plan.schedule.map((slot, idx) => (
              <li
                key={`${slot.start}-${idx}`}
                className="relative animate-fade-up"
                style={{ animationDelay: `${idx * 55}ms` }}
              >
                <span
                  className="absolute -left-[27px] top-4 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-cyan-400 bg-[#0B0F1A] sm:-left-[35px]"
                  aria-hidden="true"
                />
                <div className="rounded-xl border border-slate-800/90 bg-slate-900/65 p-4 transition hover:border-cyan-500/35">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-cyan-200">
                        {slot.start} &ndash; {slot.end}
                      </span>
                      <h3 className="text-sm font-semibold text-white sm:text-base">
                        {slot.activity}
                      </h3>
                    </div>
                    <span className="inline-flex w-fit items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
                      <UserCheck className="h-3 w-3" aria-hidden="true" />
                      {slot.owner}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* TAB 2: BUDGET */}
      {activeTab === 'budget' && (
        <div className="space-y-5 animate-fade-up" role="tabpanel">
          {/* Interactive What-If Slider */}
          <div className="glass-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Sliders className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    What-If Budget Simulator
                  </h2>
                  <p className="text-xs text-slate-400">
                    Drag to simulate budget changes &mdash; categories &amp; per-guest cost recalculate live
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-display text-lg font-bold text-cyan-300">
                  {formatINR(whatIfBudget)}
                </span>
                {sliderChanged && (
                  <button
                    type="button"
                    onClick={() => setWhatIfBudget(result.input.budgetINR)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="whatIfSlider" className="sr-only">
                Simulate total event budget in INR
              </label>
              <input
                id="whatIfSlider"
                type="range"
                min={minSlider}
                max={maxSlider}
                step={sliderStep}
                value={whatIfBudget}
                onChange={(e) => setWhatIfBudget(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-violet-500"
              />
              <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                <span>50% ({formatCompactINR(minSlider)})</span>
                <span>Original: {formatCompactINR(result.input.budgetINR)}</span>
                <span>175% ({formatCompactINR(maxSlider)})</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Donut Card */}
            <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-5 lg:col-span-5">
              <BudgetDonutSvg items={recalculatedBudget} totalBudget={whatIfBudget} />
            </div>

            {/* Category Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              {recalculatedBudget.map((cat, idx) => (
                <div
                  key={`${cat.category}-${idx}`}
                  className="glass-card glass-card-hover rounded-2xl p-4 animate-fade-up"
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: DONUT_PALETTE[idx % DONUT_PALETTE.length] }}
                      />
                      <h3 className="text-sm font-semibold text-white">{cat.category}</h3>
                    </div>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs font-semibold text-cyan-300">
                      {cat.percent}%
                    </span>
                  </div>
                  <div className="mt-2 font-display text-xl font-bold text-white">
                    {formatINR(cat.amountINR)}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{cat.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CHECKLIST */}
      {activeTab === 'checklist' && (
        <div className="space-y-5 animate-fade-up" role="tabpanel">
          <div className="glass-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <ProgressRingSvg completed={doneCount} total={totalTasks} />
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  T-Minus Execution Checklist
                </h2>
                <p className="text-xs text-slate-400">
                  Real deadlines anchored between today (9 Dec 2026) and{' '}
                  {formatDisplayDate(result.input.date)}. Progress saves automatically.
                </p>
              </div>
            </div>
            <div className="text-xs text-slate-300">
              <span className="font-semibold text-cyan-300">{totalTasks - doneCount}</span>{' '}
              tasks remaining
            </div>
          </div>

          <div className="space-y-4">
            {groupedChecklist.map((group) => (
              <div key={group.phase} className="glass-card rounded-2xl p-5">
                <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-violet-300">
                  {group.phase}
                </h3>
                <ul className="space-y-2.5">
                  {group.items.map((item) => {
                    const checked = Boolean(checkedTasks[item.idx]);
                    const deadlineIso = getDeadlineIso(result.input.date, item.daysBeforeEvent);
                    return (
                      <li key={item.idx}>
                        <label
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                            checked
                              ? 'border-emerald-500/30 bg-emerald-500/5 opacity-75'
                              : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleTask(item.idx)}
                            className="sr-only"
                          />
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                              checked
                                ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                                : 'border-slate-600 bg-slate-900 text-transparent'
                            }`}
                            aria-hidden="true"
                          >
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`text-sm font-medium ${
                                  checked ? 'line-through text-slate-400' : 'text-white'
                                }`}
                              >
                                {item.task}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                  PRIORITY_BADGES[item.priority] || PRIORITY_BADGES.medium
                                }`}
                              >
                                {item.priority}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                              <span className="text-cyan-300 font-medium">
                                T-{item.daysBeforeEvent} &middot; {formatDisplayDate(deadlineIso)}
                              </span>
                              <span>Category: {item.category}</span>
                              <span>Owner: {item.owner}</span>
                            </div>
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: RISK REPORT */}
      {activeTab === 'risk' && (
        <div className="space-y-5 animate-fade-up" role="tabpanel">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Risk Gauge + Verdict */}
            <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-6 text-center lg:col-span-4">
              <RiskGaugeSvg score={result.riskScore} />
              <p className="mt-3 text-xs leading-relaxed text-slate-300">
                {result.devil?.verdict}
              </p>
            </div>

            {/* Deterministic Validators Scorecard */}
            <div className="glass-card rounded-2xl p-5 sm:p-6 lg:col-span-8">
              <h2 className="mb-3 font-display text-base font-semibold text-white">
                Deterministic Rule Audit (7 Hard Checks)
              </h2>
              <ul className="space-y-2">
                {(result.devil?.deterministic?.checks || []).map((chk) => (
                  <li
                    key={chk.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {chk.passed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                      )}
                      <span className={chk.passed ? 'text-slate-200' : 'text-rose-200 font-medium'}>
                        {chk.label}
                      </span>
                    </div>
                    {chk.meta && (
                      <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                        {chk.meta}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* What Changed Between Rounds */}
          {result.roundDiffs?.length > 0 && (
            <div className="glass-card rounded-2xl p-5 sm:p-6">
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-white">
                <Sparkles className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                What Changed Between Rounds
              </h3>
              <div className="space-y-2.5">
                {result.roundDiffs.map((diff) => (
                  <div
                    key={diff.round}
                    className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3.5 text-xs text-cyan-100"
                  >
                    <strong className="text-cyan-300">Round {diff.round} Revision:</strong>{' '}
                    {diff.summary}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Resolved vs Unresolved Issues */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-5">
              <h3 className="mb-3 font-display text-base font-semibold text-emerald-300">
                Resolved During Revision ({result.resolvedIssues?.length || 0})
              </h3>
              {result.resolvedIssues?.length ? (
                <ul className="space-y-2.5">
                  {result.resolvedIssues.map((issue) => (
                    <li
                      key={issue.id}
                      className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-emerald-200">{issue.title}</span>
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-200">
                          Fixed R{issue.resolvedInRound || 2}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-400">{issue.detail}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">
                  No round-1 rejections needed &mdash; initial draft passed cleanly.
                </p>
              )}
            </div>

            <div className="glass-card rounded-2xl p-5">
              <h3 className="mb-3 font-display text-base font-semibold text-amber-300">
                Active Advisories &amp; Unresolved ({result.unresolvedIssues?.length || 0})
              </h3>
              {result.unresolvedIssues?.length ? (
                <ul className="space-y-2.5">
                  {result.unresolvedIssues.map((issue) => {
                    const Icon =
                      issue.severity === 'critical'
                        ? AlertCircle
                        : issue.severity === 'warning'
                        ? AlertTriangle
                        : Info;
                    const tone =
                      issue.severity === 'critical'
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                        : issue.severity === 'warning'
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                        : 'border-slate-700 bg-slate-800/50 text-slate-200';
                    return (
                      <li key={issue.id} className={`rounded-xl border p-3 text-xs ${tone}`}>
                        <div className="flex items-start gap-2">
                          <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold">{issue.title}</span>
                              <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] uppercase">
                                {issue.severity}
                              </span>
                            </div>
                            <p className="mt-1 opacity-85">{issue.detail}</p>
                            {issue.fixHint && (
                              <p className="mt-1 text-[11px] opacity-75">
                                Tip: {issue.fixHint}
                              </p>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">
                  Zero open advisories. Ready for execution!
                </p>
              )}
            </div>
          </div>

          {/* Full Agent Conversation Log */}
          <div className="glass-card rounded-2xl p-5 sm:p-6">
            <h3 className="mb-3 font-display text-base font-semibold text-white">
              Full Agent Conversation Log
            </h3>
            <div className="space-y-2.5">
              {(result.agentLog || []).map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-r-xl border-l-4 p-3 text-xs ${
                    AGENT_LOG_STYLES[entry.agent] || 'border-l-slate-500 bg-slate-800/60'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-semibold uppercase tracking-wide">
                      {entry.agent === 'devil' ? "Devil's Advocate" : entry.agent} &middot; Round{' '}
                      {entry.round}
                    </span>
                    <span className="font-mono text-[10px] opacity-70">{entry.timestamp}</span>
                  </div>
                  <p className="leading-relaxed opacity-95">{entry.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
