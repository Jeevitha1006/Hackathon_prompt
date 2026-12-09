import { TODAY_ISO, daysUntil, formatINR, getResolvedEventLabel } from './constants.js';

const EVENT_PER_GUEST_BOUNDS = {
  Wedding: { min: 1000, max: 50000 },
  Birthday: { min: 300, max: 15000 },
  'Corporate Conference': { min: 700, max: 25000 },
  Hackathon: { min: 250, max: 10000 },
  'College Fest': { min: 150, max: 6000 },
  'Product Launch': { min: 800, max: 35000 },
  'Baby Shower': { min: 350, max: 12000 },
  Custom: { min: 200, max: 50000 },
};

/**
 * Parses time strings such as "09:00", "9:30 AM", "14:30", or "Day 1 09:00"
 * into comparable minutes from Day 1 00:00.
 */
export function parseScheduleTimeToMinutes(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  let dayOffset = 0;
  const dayMatch = trimmed.match(/day\s*(\d+)/i);
  if (dayMatch) {
    dayOffset = Math.max(0, Number(dayMatch[1]) - 1) * 1440;
  }

  const timeMatch = trimmed.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!timeMatch) return null;

  let hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const meridiem = timeMatch[3]?.toUpperCase();

  if (minutes < 0 || minutes > 59 || hours < 0 || hours > 24) return null;

  if (meridiem === 'AM') {
    if (hours === 12) hours = 0;
  } else if (meridiem === 'PM') {
    if (hours < 12) hours += 12;
  }

  return dayOffset + hours * 60 + minutes;
}

/**
 * Runs all deterministic Devil's Advocate checks against a Workhorse plan.
 * Returns structured pass/fail rows, issue objects (critical/warning/info), and risk delta.
 */
export function validatePlan(plan, eventInput) {
  const checks = [];
  const issues = [];

  const schedule = Array.isArray(plan?.schedule) ? plan.schedule : [];
  const budget = Array.isArray(plan?.budget) ? plan.budget : [];
  const checklist = Array.isArray(plan?.checklist) ? plan.checklist : [];

  const totalBudget = Number(eventInput?.budgetINR) || 0;
  const guests = Number(eventInput?.guests) || 1;
  const eventType = eventInput?.eventType || 'Custom';
  const eventLabel = getResolvedEventLabel(eventInput || { eventType });
  const leadDays = Math.max(1, daysUntil(eventInput?.date, TODAY_ISO));

  // 1. No empty sections
  const hasSchedule = schedule.length > 0;
  const hasBudget = budget.length > 0;
  const hasChecklist = checklist.length > 0;
  const allSectionsPresent = hasSchedule && hasBudget && hasChecklist;
  checks.push({
    id: 'non_empty_sections',
    label: 'All plan sections populated (schedule, budget, checklist)',
    passed: allSectionsPresent,
    severity: 'critical',
  });
  if (!allSectionsPresent) {
    const missing = [];
    if (!hasSchedule) missing.push('schedule');
    if (!hasBudget) missing.push('budget');
    if (!hasChecklist) missing.push('checklist');
    issues.push({
      id: 'det-empty-sections',
      source: 'validator',
      severity: 'critical',
      area: 'structure',
      title: `Missing required sections: ${missing.join(', ')}`,
      detail: `Workhorse returned empty arrays for: ${missing.join(', ')}.`,
      fixHint: `Populate complete entries for ${missing.join(', ')}.`,
    });
  }

  // 2. Budget percents sum to 100 and amounts sum to totalBudget
  const percentSum = budget.reduce((acc, item) => acc + (Number(item?.percent) || 0), 0);
  const amountSum = budget.reduce((acc, item) => acc + (Number(item?.amountINR) || 0), 0);
  const percentOk = hasBudget && Math.abs(percentSum - 100) <= 0.5;
  const amountTolerance = Math.max(100, Math.round(totalBudget * 0.005));
  const amountOk = hasBudget && totalBudget > 0 && Math.abs(amountSum - totalBudget) <= amountTolerance;
  const budgetTotalsOk = percentOk && amountOk;

  checks.push({
    id: 'budget_sum',
    label: `Budget sums to 100% & ${formatINR(totalBudget)}`,
    passed: budgetTotalsOk,
    severity: 'critical',
    meta: `${percentSum.toFixed(1).replace(/\.0$/, '')}% / ${formatINR(amountSum)}`,
  });

  if (!budgetTotalsOk && hasBudget) {
    issues.push({
      id: 'det-budget-sum',
      source: 'validator',
      severity: 'critical',
      area: 'budget',
      title: 'Budget allocation does not reconcile to 100% / total INR',
      detail: `Percentages sum to ${percentSum.toFixed(1)}% (must be 100%) and amounts sum to ${formatINR(amountSum)} vs target ${formatINR(totalBudget)}.`,
      fixHint: `Adjust category percentages to sum to 100% and scale amountINR values to total ${formatINR(totalBudget)}.`,
    });
  }

  // 3. Contingency at least 5%
  const contingencyRow = budget.find((b) =>
    /contingenc|buffer|reserve|emergency|misc/i.test(String(b?.category || ''))
  );
  const contingencyPct = Number(contingencyRow?.percent) || 0;
  const contingencyOk = Boolean(contingencyRow) && contingencyPct >= 5;

  checks.push({
    id: 'contingency_min',
    label: 'Contingency reserve >= 5%',
    passed: contingencyOk,
    severity: 'critical',
    meta: contingencyRow ? `${contingencyPct}%` : 'Missing',
  });

  if (!contingencyOk && hasBudget) {
    issues.push({
      id: 'det-contingency',
      source: 'validator',
      severity: 'critical',
      area: 'budget',
      title: 'Contingency reserve below 5% minimum',
      detail: contingencyRow
        ? `Contingency ("${contingencyRow.category}") is ${contingencyPct}%, below the mandatory 5% safety buffer.`
        : 'No Contingency / Emergency Buffer category was included in the budget split.',
      fixHint: 'Include a "Contingency Reserve" category with at least 5% of total budget and rebalance other categories.',
    });
  }

  // 4. No schedule overlaps
  const parsedSlots = schedule
    .map((slot, idx) => {
      const start = parseScheduleTimeToMinutes(slot?.start);
      let end = parseScheduleTimeToMinutes(slot?.end);
      if (start !== null && end !== null && end < start) {
        // Overnight slot (e.g., 22:00 to 02:00)
        end += 1440;
      }
      return { idx, slot, start, end };
    })
    .filter((s) => s.start !== null && s.end !== null)
    .sort((a, b) => a.start - b.start);

  const overlaps = [];
  for (let i = 0; i < parsedSlots.length; i += 1) {
    const cur = parsedSlots[i];
    if (cur.end <= cur.start) {
      overlaps.push(`"${cur.slot.activity || `Slot ${cur.idx + 1}`}" ends before/at start (${cur.slot.start}–${cur.slot.end})`);
    }
    if (i > 0) {
      const prev = parsedSlots[i - 1];
      if (cur.start < prev.end) {
        overlaps.push(
          `"${prev.slot.activity || 'Slot'}" (${prev.slot.start}–${prev.slot.end}) overlaps "${cur.slot.activity || 'Slot'}" (${cur.slot.start}–${cur.slot.end})`
        );
      }
    }
  }

  const noOverlaps = hasSchedule && parsedSlots.length === schedule.length && overlaps.length === 0;
  checks.push({
    id: 'schedule_no_overlaps',
    label: 'No schedule overlaps or invalid time ranges',
    passed: noOverlaps,
    severity: 'critical',
    meta: overlaps.length ? `${overlaps.length} conflict(s)` : `${schedule.length} slots`,
  });

  if (!noOverlaps && hasSchedule) {
    issues.push({
      id: 'det-schedule-overlap',
      source: 'validator',
      severity: 'critical',
      area: 'schedule',
      title: 'Schedule has overlapping or unparseable time slots',
      detail:
        overlaps.length > 0
          ? overlaps.slice(0, 3).join('; ')
          : 'One or more schedule slots have missing or unparseable start/end times (use HH:MM 24h format).',
      fixHint: 'Ensure every schedule slot uses sequential, non-overlapping HH:MM times (or "Day N HH:MM" for multi-day events).',
    });
  }

  // 5. No checklist deadline after event date (<0) or before today (> leadDays)
  const invalidDeadlines = checklist.filter((item) => {
    const d = Number(item?.daysBeforeEvent);
    return !Number.isFinite(d) || d < 0 || d > leadDays;
  });
  const deadlinesOk = hasChecklist && invalidDeadlines.length === 0;

  checks.push({
    id: 'checklist_deadlines',
    label: `Checklist deadlines within window (0 to ${leadDays} days before event)`,
    passed: deadlinesOk,
    severity: 'critical',
    meta: invalidDeadlines.length ? `${invalidDeadlines.length} out of range` : 'All valid',
  });

  if (!deadlinesOk && hasChecklist) {
    issues.push({
      id: 'det-checklist-deadlines',
      source: 'validator',
      severity: 'critical',
      area: 'checklist',
      title: 'Checklist tasks fall outside today-to-event timeline',
      detail: `${invalidDeadlines.length} task(s) have daysBeforeEvent outside 0..${leadDays} (either before 9 Dec 2026 or after the event date).`,
      fixHint: `Clamp every task's daysBeforeEvent between 0 and ${leadDays}.`,
    });
  }

  // 6. Cost per guest plausible for event type
  const perGuest = guests > 0 ? totalBudget / guests : 0;
  const bounds = EVENT_PER_GUEST_BOUNDS[eventType] || EVENT_PER_GUEST_BOUNDS.Custom;
  const perGuestPlausible = perGuest >= bounds.min && perGuest <= bounds.max;

  checks.push({
    id: 'cost_per_guest_plausible',
    label: `Cost per guest plausible for ${eventLabel} (${formatINR(Math.round(perGuest))}/guest)`,
    passed: perGuestPlausible,
    severity: perGuest < bounds.min * 0.6 ? 'critical' : 'warning',
    meta: `${formatINR(Math.round(perGuest))}`,
  });

  if (!perGuestPlausible) {
    const isTooLow = perGuest < bounds.min;
    const isSevere = perGuest < bounds.min * 0.6;
    issues.push({
      id: 'det-per-guest',
      source: 'validator',
      severity: isSevere ? 'critical' : 'warning',
      area: 'budget',
      title: isTooLow
        ? `Low per-guest budget (${formatINR(Math.round(perGuest))}) for ${eventLabel}`
        : `Very high per-guest budget (${formatINR(Math.round(perGuest))}) for ${eventLabel}`,
      detail: isTooLow
        ? `Typical minimum for ${eventLabel} is ~${formatINR(bounds.min)}/guest. Consider trimming non-essential decor or tightening guest count.`
        : `Per-guest spend exceeds typical ceiling (${formatINR(bounds.max)}/guest). Verify luxury/AV line items are intentional.`,
      fixHint: isTooLow
        ? 'Prioritize Catering & Venue essentials and note cost-saving measures in budget reasons.'
        : 'Confirm high-value categories justify the allocation.',
    });
  }

  // 7. Catering share sensible for guest count
  const cateringRow = budget.find((b) =>
    /cater|food|beverage|meal|refreshment|hospitality|f&b/i.test(String(b?.category || ''))
  );
  const cateringPct = Number(cateringRow?.percent) || 0;
  const minCateringPct = guests >= 50 ? 22 : 15;
  const maxCateringPct = 60;
  const cateringSensible =
    Boolean(cateringRow) && cateringPct >= minCateringPct && cateringPct <= maxCateringPct;

  checks.push({
    id: 'catering_sensible',
    label: `Catering share sensible for ${guests} guests (${minCateringPct}%–${maxCateringPct}%)`,
    passed: cateringSensible,
    severity: !cateringRow || cateringPct < 12 ? 'critical' : 'warning',
    meta: cateringRow ? `${cateringPct}%` : 'Missing',
  });

  if (!cateringSensible && hasBudget) {
    const isSevere = !cateringRow || cateringPct < 12;
    issues.push({
      id: 'det-catering',
      source: 'validator',
      severity: isSevere ? 'critical' : 'warning',
      area: 'budget',
      title: !cateringRow
        ? 'No Catering / Food & Beverage category found'
        : `Catering share (${cateringPct}%) outside recommended ${minCateringPct}%–${maxCateringPct}% range for ${guests} guests`,
      detail: `For ${guests} guests, food & hospitality typically requires ${minCateringPct}%–${maxCateringPct}% of total budget to avoid shortages.`,
      fixHint: `Ensure Catering / Food & Beverages is allocated between ${minCateringPct}% and ${maxCateringPct}%.`,
    });
  }

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    passed: criticalCount === 0,
    criticalCount,
    warningCount,
    checks,
    issues,
  };
}

/**
 * Computes an overall Risk Score (0 = safest, 100 = highest risk) from deterministic + AI issues.
 */
export function computeRiskScore(issues = []) {
  let score = 12; // baseline residual event execution risk
  for (const issue of issues) {
    if (issue.severity === 'critical') score += 24;
    else if (issue.severity === 'warning') score += 10;
    else score += 3;
  }
  return Math.max(5, Math.min(98, score));
}
