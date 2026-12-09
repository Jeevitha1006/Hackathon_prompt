import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { validatePlan, parseScheduleTimeToMinutes, computeRiskScore } from '../src/lib/validators.js';
import { buildFallbackPlan, getPrecomputedExamplePlan } from '../src/lib/fallback.js';
import { EVENT_TYPES, EXAMPLE_EVENT_INPUT } from '../src/lib/constants.js';

describe('parseScheduleTimeToMinutes', () => {
  it('parses 24-hour and Day N formats correctly', () => {
    assert.equal(parseScheduleTimeToMinutes('09:30'), 570);
    assert.equal(parseScheduleTimeToMinutes('2:15 PM'), 855);
    assert.equal(parseScheduleTimeToMinutes('Day 2 08:00'), 1440 + 480);
  });
});

describe('validatePlan deterministic rules', () => {
  it('passes all checks for every fallback event template', () => {
    for (const type of EVENT_TYPES) {
      const input = {
        eventType: type.id,
        customEventType: type.id === 'Custom' ? 'Charity Gala' : '',
        date: '2027-02-20',
        budgetINR: Math.max(150000, type.minPerGuestINR * 120),
        guests: 100,
        city: 'Mumbai',
        theme: 'Modern',
        mustHaves: 'Accessible entry',
      };
      const plan = buildFallbackPlan(input);
      const res = validatePlan(plan, input);
      assert.equal(res.passed, true, `Expected ${type.id} fallback plan to pass, got: ${JSON.stringify(res.issues)}`);
      assert.equal(res.criticalCount, 0);
    }
  });

  it('passes for the precomputed example plan', () => {
    const example = getPrecomputedExamplePlan();
    const res = validatePlan(example.plan, example.input);
    assert.equal(res.passed, true);
    assert.equal(res.checks.every((c) => c.passed), true);
  });

  it('rejects a budget summing to 95% as critical', () => {
    const input = { ...EXAMPLE_EVENT_INPUT };
    const plan = buildFallbackPlan(input);
    plan.budget = plan.budget.map((row, i) =>
      i === 0 ? { ...row, percent: row.percent - 5, amountINR: row.amountINR - 22500 } : row
    );
    const res = validatePlan(plan, input);
    assert.equal(res.passed, false);
    assert.ok(res.issues.some((i) => i.id === 'det-budget-sum' && i.severity === 'critical'));
  });

  it('rejects contingency below 5% as critical', () => {
    const input = { ...EXAMPLE_EVENT_INPUT };
    const plan = buildFallbackPlan(input);
    const idx = plan.budget.findIndex((b) => /contingenc/i.test(b.category));
    const diff = plan.budget[idx].percent - 2;
    plan.budget[idx].percent = 2;
    plan.budget[0].percent += diff;
    const res = validatePlan(plan, input);
    assert.equal(res.passed, false);
    assert.ok(res.issues.some((i) => i.id === 'det-contingency' && i.severity === 'critical'));
  });

  it('rejects overlapping schedule slots as critical', () => {
    const input = { ...EXAMPLE_EVENT_INPUT };
    const plan = buildFallbackPlan(input);
    plan.schedule[1] = { ...plan.schedule[1], start: plan.schedule[0].start, end: plan.schedule[0].end };
    const res = validatePlan(plan, input);
    assert.equal(res.passed, false);
    assert.ok(res.issues.some((i) => i.id === 'det-schedule-overlap' && i.severity === 'critical'));
  });

  it('rejects checklist deadlines before today or after event date', () => {
    const input = { ...EXAMPLE_EVENT_INPUT, date: '2026-12-20' }; // 11 days from 2026-12-09
    const plan = buildFallbackPlan(input);
    plan.checklist.push({
      task: 'Impossible task before today',
      category: 'Ops',
      daysBeforeEvent: 30,
      priority: 'high',
      owner: 'Lead',
    });
    const res = validatePlan(plan, input);
    assert.equal(res.passed, false);
    assert.ok(res.issues.some((i) => i.id === 'det-checklist-deadlines' && i.severity === 'critical'));
  });

  it('computes bounded risk score between 5 and 98', () => {
    assert.equal(computeRiskScore([]), 12);
    assert.ok(computeRiskScore([{ severity: 'critical' }, { severity: 'warning' }]) > 40);
  });

  it('clamps checklist deadlines cleanly for a 1-day-away minimum-budget event', () => {
    const urgentInput = {
      eventType: 'Birthday',
      customEventType: '',
      date: '2026-12-10',
      budgetINR: 5000,
      guests: 5,
      city: '',
      theme: '',
      mustHaves: '',
    };
    const plan = buildFallbackPlan(urgentInput);
    const res = validatePlan(plan, urgentInput);
    assert.equal(res.passed, true);
    assert.ok(plan.checklist.every((t) => t.daysBeforeEvent >= 0 && t.daysBeforeEvent <= 1));
    assert.equal(
      plan.budget.reduce((sum, item) => sum + item.amountINR, 0),
      5000
    );
  });
});
