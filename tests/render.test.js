import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { EXAMPLE_EVENT_INPUT } from '../src/lib/constants.js';
import { getPrecomputedExamplePlan } from '../src/lib/fallback.js';
import { runTriAgentOrchestration } from '../src/lib/orchestrator.js';
import agentHandler from '../api/agent.js';

async function loadComponent(entryRelPath, tmpDir) {
  const outFile = path.join(
    tmpDir,
    `${path.basename(entryRelPath, path.extname(entryRelPath))}-${Date.now()}.mjs`
  );
  await esbuild.build({
    entryPoints: [entryRelPath],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    packages: 'external',
    loader: { '.css': 'empty' },
  });
  return import(pathToFileURL(outFile).href);
}

describe('React component SSR render audit', () => {
  const tmpDir = path.join(process.cwd(), 'node_modules', '.ema-ssr-test');
  fs.mkdirSync(tmpDir, { recursive: true });
  after(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('renders App, InputForm, WarRoom, and ResultsView cleanly without runtime errors', async () => {
    const { default: App } = await loadComponent('src/App.jsx', tmpDir);
    const { default: InputForm } = await loadComponent('src/components/InputForm.jsx', tmpDir);
    const { default: WarRoom } = await loadComponent('src/components/WarRoom.jsx', tmpDir);
    const { default: ResultsView } = await loadComponent('src/components/ResultsView.jsx', tmpDir);

    const appHtml = renderToStaticMarkup(React.createElement(App));
    assert.ok(appHtml.includes('Event Manager'));
    assert.ok(appHtml.includes('Launch Tri-Agent War Room'));

    const formHtml = renderToStaticMarkup(
      React.createElement(InputForm, {
        initialForm: EXAMPLE_EVENT_INPUT,
        onSubmit: () => {},
        onTryExample: () => {},
      })
    );
    assert.ok(formHtml.includes('Live Budget per Guest'));
    assert.ok(formHtml.includes('Try example'));

    const example = getPrecomputedExamplePlan();
    const warHtml = renderToStaticMarkup(
      React.createElement(WarRoom, {
        eventInput: example.input,
        round: 2,
        agentStates: {
          mastermind: { status: 'done', note: '4 tasks assigned' },
          workhorse: { status: 'done', note: 'Revised round 2' },
          devil: { status: 'rejected', note: 'Sent back!' },
        },
        logs: example.agentLog,
        checks: example.devil.deterministic.checks,
        revisionBanner: { key: 'r2', targetRound: 2, issues: example.resolvedIssues },
        isRunning: false,
        error: null,
        hasResult: true,
        onRetry: () => {},
        onViewResults: () => {},
      })
    );
    assert.ok(warHtml.includes('Tri-Agent War Room'));
    assert.ok(warHtml.includes('Sent Back for Revision (Round 2)'));
    assert.ok(warHtml.includes('Live Guardrail Validators'));

    const scheduleHtml = renderToStaticMarkup(
      React.createElement(ResultsView, {
        result: example,
        checkedTasks: { 0: true },
        onToggleTask: () => {},
        onEditInput: () => {},
        onOpenWarRoom: () => {},
        initialTab: 'schedule',
      })
    );
    assert.ok(scheduleHtml.includes('Hackathon Master Plan'));
    assert.ok(scheduleHtml.includes('Run-of-Show Timeline'));

    const budgetHtml = renderToStaticMarkup(
      React.createElement(ResultsView, {
        result: example,
        checkedTasks: { 0: true },
        onToggleTask: () => {},
        onEditInput: () => {},
        onOpenWarRoom: () => {},
        initialTab: 'budget',
      })
    );
    assert.ok(budgetHtml.includes('What-If Budget Simulator'));
    assert.ok(budgetHtml.includes('Budget breakdown donut chart'));

    const checklistHtml = renderToStaticMarkup(
      React.createElement(ResultsView, {
        result: example,
        checkedTasks: { 0: true },
        onToggleTask: () => {},
        onEditInput: () => {},
        onOpenWarRoom: () => {},
        initialTab: 'checklist',
      })
    );
    assert.ok(checklistHtml.includes('T-Minus Execution Checklist'));
    assert.ok(checklistHtml.includes('Early Strategy'));

    const riskHtml = renderToStaticMarkup(
      React.createElement(ResultsView, {
        result: example,
        checkedTasks: { 0: true },
        onToggleTask: () => {},
        onEditInput: () => {},
        onOpenWarRoom: () => {},
        initialTab: 'risk',
      })
    );
    assert.ok(riskHtml.includes('Deterministic Rule Audit'));
    assert.ok(riskHtml.includes('What Changed Between Rounds'));
    assert.ok(riskHtml.includes('Full Agent Conversation Log'));
  });

  it('runs end-to-end Demo mode through /api/agent when GEMINI_API_KEY is absent', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const apiTransport = async (role, payload) => {
      let bodyOut = null;
      await agentHandler(
        { method: 'POST', body: { role, payload } },
        {
          setHeader() {},
          status() {
            return this;
          },
          json(b) {
            bodyOut = b;
            return this;
          },
        }
      );
      return bodyOut;
    };

    const res = await runTriAgentOrchestration(
      EXAMPLE_EVENT_INPUT,
      {},
      { transport: apiTransport, stepDelayMs: 0 }
    );
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;

    assert.equal(res.mode, 'demo');
    assert.equal(res.devil.approved, true);
    assert.ok(res.plan.schedule.length >= 5);
    assert.ok(res.plan.budget.length >= 5);
    assert.ok(res.plan.checklist.length >= 5);
    assert.ok(res.agentLog.length >= 3);
  });
});
