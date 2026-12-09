import { useState } from 'react';
import { formatCompactINR, formatINR } from '../lib/constants';

export const DONUT_PALETTE = [
  '#8B5CF6', // violet
  '#06B6D4', // cyan
  '#10B981', // emerald
  '#F59E0B', // amber
  '#EC4899', // pink
  '#6366F1', // indigo
  '#F97316', // orange
];

export function BudgetDonutSvg({ items = [], totalBudget = 0 }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const radius = 78;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = items.map((item, idx) => {
    const pct = Math.max(0, Number(item.percent) || 0);
    const dashLength = (pct / 100) * circumference;
    const startAngle = (cumulativePercent / 100) * 360 - 90;
    cumulativePercent += pct;
    return {
      ...item,
      idx,
      color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
      dashLength,
      dashGap: Math.max(0, circumference - dashLength),
      rotation: startAngle,
    };
  });

  const activeItem = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 220 220" className="h-56 w-56 sm:h-64 sm:w-64" role="img" aria-label="Budget breakdown donut chart">
          <circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.12)"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg) => {
            const isActive = hoveredIdx === seg.idx;
            return (
              <circle
                key={`${seg.category}-${seg.idx}`}
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? strokeWidth + 5 : strokeWidth}
                strokeDasharray={`${seg.dashLength} ${seg.dashGap}`}
                strokeLinecap="butt"
                transform={`rotate(${seg.rotation} 110 110)`}
                className="donut-segment cursor-pointer transition-all duration-200"
                style={{
                  '--dash-total': `${circumference}`,
                  '--dash-offset': '0',
                  opacity: hoveredIdx === null || isActive ? 1 : 0.45,
                }}
                onMouseEnter={() => setHoveredIdx(seg.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(seg.idx)}
                onBlur={() => setHoveredIdx(null)}
                tabIndex={0}
                aria-label={`${seg.category}: ${seg.percent}% (${formatINR(seg.amountINR)})`}
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {activeItem ? activeItem.category : 'Total Budget'}
          </span>
          <span className="mt-0.5 font-display text-xl font-bold text-white sm:text-2xl">
            {activeItem ? formatCompactINR(activeItem.amountINR) : formatCompactINR(totalBudget)}
          </span>
          <span className="mt-0.5 text-xs text-cyan-300">
            {activeItem ? `${activeItem.percent}% of split` : `${items.length} categories`}
          </span>
        </div>
      </div>

      {/* Compact Legend */}
      <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs">
        {segments.map((seg) => (
          <button
            key={seg.category}
            type="button"
            onMouseEnter={() => setHoveredIdx(seg.idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition ${
              hoveredIdx === seg.idx ? 'bg-slate-800 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
            <span className="max-w-[140px] truncate">{seg.category}</span>
            <span className="text-slate-400">{seg.percent}%</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ProgressRingSvg({ completed = 0, total = 0 }) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <div className="relative flex h-22 w-22 shrink-0 items-center justify-center">
      <svg viewBox="0 0 88 88" className="h-22 w-22 -rotate-90" role="img" aria-label={`${pct}% checklist tasks completed`}>
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth="8"
        />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-base font-bold text-white">{pct}%</span>
        <span className="text-[10px] text-slate-400">
          {completed}/{total}
        </span>
      </div>
    </div>
  );
}

export function RiskGaugeSvg({ score = 15 }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const r = 74;
  const arcLen = Math.PI * r;
  const fillLen = (clamped / 100) * arcLen;

  let tone = { label: 'Low Risk', stroke: '#10B981', textClass: 'text-emerald-300' };
  if (clamped >= 60) {
    tone = { label: 'High Risk', stroke: '#F43F5E', textClass: 'text-rose-300' };
  } else if (clamped >= 30) {
    tone = { label: 'Moderate Risk', stroke: '#F59E0B', textClass: 'text-amber-300' };
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 180 105" className="h-32 w-52" role="img" aria-label={`Event risk score ${clamped} out of 100 (${tone.label})`}>
          {/* Background semi-circle */}
          <path
            d="M 16 90 A 74 74 0 0 1 164 90"
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="14"
            strokeLinecap="round"
          />
          {/* Value arc */}
          <path
            d="M 16 90 A 74 74 0 0 1 164 90"
            fill="none"
            stroke={tone.stroke}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={`${fillLen} ${arcLen}`}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute bottom-2 flex flex-col items-center">
          <span className="font-display text-3xl font-bold text-white">{clamped}</span>
          <span className={`text-xs font-semibold ${tone.textClass}`}>{tone.label}</span>
        </div>
      </div>
    </div>
  );
}
