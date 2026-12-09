import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { runTriAgentOrchestration } from '../src/lib/orchestrator.js';
import { buildFallbackMastermind, buildFallbackPlan } from '../src/lib/fallback.js';
import { EXAMPLE_EVENT_INPUT } from '../src/lib/constants.js';
import { stripCodeFences, validateAgentShape, default as agentHandler } from '../api/agent.js';
import { buildIcsContent } from '../src/lib/calendar.js';

describe('api/agent defensive JSON helpers & handler', () => {
  it('strips markdown code fences cleanly', () => {
    const fenced = '```json\n{"verdict":"ok","issues":[]}\n```';
    assert.equal(stripCodeFences(fenced), '{"verdict":"ok","issues":[]}');
  });

  it('validates role shapes accurately', () => {
    assert.equal(validateAgentShape('devil', { verdict: 'ok', issues: [] }).valid, true);
    assert.equal(validateAgentShape('devil', { issues: [] }).valid, false);
    assert.equal(
      validateAgentShape('mastermind', {
        summary: 'plan',
        tasks: [{ id: '1', group: 'budget', title: 'Split' }],
      }).valid,
      true
    );
  });

  it('degrades gracefully with fallbackRequired when GEMINI_API_KEY is unset', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    let statusCode = null;
    let jsonBody = null;
    const mockRes = {
      setHeader() {},
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
        return this;
      },
    };
    await agentHandler({ method: 'POST', body: { role: 'mastermind', payload: {} } }, mockRes);
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;

    assert.equal(statusCode, 200);
    assert.equal(jsonBody.ok, false);
    assert.equal(jsonBody.fallbackRequired, true);
    assert.equal(jsonBody.reason, 'NO_API_KEY');
  });

  it('generates valid RFC 5545 .ics calendar output', () => {
    const plan = buildFallbackPlan(EXAMPLE_EVENT_INPUT);
    const ics = buildIcsContent(EXAMPLE_EVENT_INPUT, plan.schedule);
    assert.ok(ics.includes('BEGIN:VCALENDAR'));
    assert.ok(ics.includes('BEGIN:VEVENT'));
    assert.ok(ics.includes('SUMMARY:Hackathon:'));
    assert.ok(ics.includes('END:VCALENDAR'));
  });
});

describe('M4 Revision Loop orchestration', () => {
  it('rejects a forced 95% budget in Round 1 and fixes it in Round 2', async () => {
    const input = { ...EXAMPLE_EVENT_INPUT };
    const revisionsTriggered = [];
    let workhorseCalls = 0;

    const mockTransport = async (role, payload) => {
      if (role === 'mastermind') {
        return { ok: true, data: buildFallbackMastermind(input) };
      }

      if (role === 'workhorse') {
        workhorseCalls += 1;
        const plan = buildFallbackPlan(input);
        if (workhorseCalls === 1) {
          // Force 95% sum by dropping 5% from first category
          plan.budget = plan.budget.map((b, idx) =>
            idx === 0
              ? {
                  ...b,
                  percent: b.percent - 5,
                  amountINR: Math.round((input.budgetINR * (b.percent - 5)) / 100),
                }
              : b
          );
          return {
            ok: true,
            data: { ...plan, revisionSummary: 'Initial draft (intentionally 95% budget)' },
          };
        }
        // Round 2 fixes it after receiving Devil critique
        assert.ok(
          Array.isArray(payload.critiqueIssues) &&
            payload.critiqueIssues.some((c) => c.id === 'det-budget-sum'),
          'Expected Round 2 Workhorse payload to contain det-budget-sum critique'
        );
        return {
          ok: true,
          data: { ...plan, revisionSummary: 'Fixed budget reconciliation to 100% in Round 2' },
        };
      }

      if (role === 'devil') {
        return {
          ok: true,
          data: {
            verdict:
              payload.round === 1
                ? 'Budget does not sum to 100%.'
                : 'Round 2 reconciled cleanly.',
            issues: [],
          },
        };
      }

      return { ok: false, fallbackRequired: true };
    };

    const result = await runTriAgentOrchestration(
      input,
      {
        onRevision: (targetRound, issues) => {
          revisionsTriggered.push({ targetRound, issues });
        },
      },
      { transport: mockTransport, stepDelayMs: 0 }
    );

    assert.equal(workhorseCalls, 2);
    assert.equal(revisionsTriggered.length, 1);
    assert.equal(revisionsTriggered[0].targetRound, 2);
    assert.equal(result.rounds, 2);
    assert.equal(result.devil.approved, true);
    assert.ok(result.resolvedIssues.some((i) => i.id === 'det-budget-sum'));
    assert.equal(result.roundDiffs.length, 1);
  });

  it('caps revisions at 2 rounds and marks remaining critical issues unresolved', async () => {
    const input = { ...EXAMPLE_EVENT_INPUT };
    let workhorseCalls = 0;

    const brokenTransport = async (role) => {
      if (role === 'mastermind') return { ok: true, data: buildFallbackMastermind(input) };
      if (role === 'workhorse') {
        workhorseCalls += 1;
        const plan = buildFallbackPlan(input);
        // Always stay broken at 95%
        plan.budget[0].percent -= 5;
        plan.budget[0].amountINR -= Math.round(input.budgetINR * 0.05);
        return { ok: true, data: { ...plan, revisionSummary: `Attempt ${workhorseCalls}` } };
      }
      if (role === 'devil') {
        return { ok: true, data: { verdict: 'Still broken', issues: [] } };
      }
      return { ok: false, fallbackRequired: true };
    };

    const result = await runTriAgentOrchestration(
      input,
      {},
      { transport: brokenTransport, stepDelayMs: 0 }
    );

    assert.equal(workhorseCalls, 3); // Round 1 + max 2 revision rounds
    assert.equal(result.rounds, 3);
    assert.equal(result.devil.approved, false);
    assert.ok(result.unresolvedIssues.some((i) => i.id === 'det-budget-sum'));
  });
});

describe('Module imports & prompt templates integrity', () => {
  it('resolves all relative ES module imports across src, api, and tests', () => {
    const walk = (dir) => {
      let out = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out = out.concat(walk(full));
        else if (/\.(js|jsx)$/.test(entry.name)) out.push(full);
      }
      return out;
    };
    const files = [...walk('src'), ...walk('api'), ...walk('tests')];
    const missing = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const re = /from\s+['"](\.[^'"]+)['"]/g;
      let match;
      while ((match = re.exec(content)) !== null) {
        const target = path.resolve(path.dirname(file), match[1]);
        const exists = [target, `${target}.js`, `${target}.jsx`].some((c) => fs.existsSync(c));
        if (!exists) missing.push(`${file} -> ${match[1]}`);
      }
    }
    assert.deepEqual(missing, []);
  });

  it('includes all required sections in prompts/mastermind.md, workhorse.md, and devil.md', () => {
    for (const role of ['mastermind', 'workhorse', 'devil']) {
      const text = fs.readFileSync(path.join('prompts', `${role}.md`), 'utf8');
      for (const heading of ['## Role', '## Goal', '## Input Format', '## Output JSON Schema', '## Rules', '## Example']) {
        assert.ok(text.includes(heading), `Missing ${heading} in prompts/${role}.md`);
      }
    }
  });
});
