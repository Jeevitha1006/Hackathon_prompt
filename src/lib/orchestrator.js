import { TODAY_ISO, daysUntil, formatINR, getResolvedEventLabel } from './constants.js';
import {
  buildFallbackDevilReview,
  buildFallbackMastermind,
  buildFallbackPlan,
} from './fallback.js';
import { computeRiskScore, validatePlan } from './validators.js';

const MAX_REVISION_ROUNDS = 2;

function timestampNow() {
  const now = new Date();
  return `${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Default transport calling Vercel serverless /api/agent.
 * Falls back cleanly if /api is unreachable or returns fallbackRequired.
 */
export async function defaultAgentTransport(role, payload) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    const res = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ role, payload }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { ok: false, fallbackRequired: true, reason: `HTTP_${res.status}` };
    }
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      fallbackRequired: true,
      reason: err?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: err?.message || 'Unable to reach /api/agent',
    };
  }
}

function normalizePlanShape(raw) {
  const schedule = Array.isArray(raw?.schedule)
    ? raw.schedule.map((slot) => ({
        start: String(slot?.start || '').trim(),
        end: String(slot?.end || '').trim(),
        activity: String(slot?.activity || 'Scheduled session').trim(),
        owner: String(slot?.owner || 'Operations Lead').trim(),
      }))
    : [];

  const budget = Array.isArray(raw?.budget)
    ? raw.budget.map((row) => ({
        category: String(row?.category || 'General').trim(),
        percent: Number(row?.percent) || 0,
        amountINR: Math.round(Number(row?.amountINR) || 0),
        reason: String(row?.reason || 'Allocated event expense').trim(),
      }))
    : [];

  const checklist = Array.isArray(raw?.checklist)
    ? raw.checklist.map((item) => ({
        task: String(item?.task || 'Event prep task').trim(),
        category: String(item?.category || 'Operations').trim(),
        daysBeforeEvent: Number(item?.daysBeforeEvent),
        priority: ['high', 'medium', 'low'].includes(String(item?.priority || '').toLowerCase())
          ? String(item.priority).toLowerCase()
          : 'medium',
        owner: String(item?.owner || 'Coordinator').trim(),
      }))
    : [];

  return { schedule, budget, checklist };
}

function summarizeRoundDiff(prevPlan, nextPlan, revisionSummary) {
  if (revisionSummary && typeof revisionSummary === 'string') {
    return revisionSummary;
  }
  const prevTotal = (prevPlan?.budget || []).reduce((s, b) => s + (Number(b.amountINR) || 0), 0);
  const nextTotal = (nextPlan?.budget || []).reduce((s, b) => s + (Number(b.amountINR) || 0), 0);
  const prevTasks = prevPlan?.checklist?.length || 0;
  const nextTasks = nextPlan?.checklist?.length || 0;
  return `Updated budget (${formatINR(prevTotal)} -> ${formatINR(nextTotal)}), ${nextPlan?.schedule?.length || 0} schedule slots, and ${nextTasks} checklist items (was ${prevTasks}).`;
}

/**
 * Orchestrates Mastermind -> Workhorse <-> Devil's Advocate (up to 2 revision rounds).
 */
export async function runTriAgentOrchestration(eventInput, callbacks = {}, options = {}) {
  const {
    onAgentState = () => {},
    onLog = () => {},
    onRound = () => {},
    onChecks = () => {},
    onRevision = () => {},
    onDemoMode = () => {},
  } = callbacks;

  const transport = options.transport || defaultAgentTransport;
  const stepDelayMs = options.stepDelayMs ?? 450;

  const leadDays = Math.max(1, daysUntil(eventInput.date, TODAY_ISO));
  const enrichedInput = {
    ...eventInput,
    eventLabel: getResolvedEventLabel(eventInput),
    leadDays,
    today: TODAY_ISO,
  };

  let isDemoMode = false;
  const agentLog = [];
  let logSeq = 0;

  const pushLog = (agent, round, text, extra = {}) => {
    logSeq += 1;
    const entry = {
      id: `log-${logSeq}`,
      agent,
      round,
      timestamp: timestampNow(),
      text,
      ...extra,
    };
    agentLog.push(entry);
    onLog(entry);
  };

  const markDemo = (reason) => {
    if (!isDemoMode) {
      isDemoMode = true;
      onDemoMode(true, reason);
    }
  };

  // --- STEP 1: MASTERMIND ---
  onRound(1);
  onAgentState('mastermind', 'working', 'Breaking event into dependency tasks...');
  onAgentState('workhorse', 'idle', 'Waiting for task breakdown');
  onAgentState('devil', 'idle', 'Standing by to audit');

  if (stepDelayMs) await delay(stepDelayMs);

  const mmRes = await transport('mastermind', enrichedInput);
  let mastermind;
  if (mmRes?.ok && mmRes.data) {
    mastermind = mmRes.data;
  } else {
    markDemo(mmRes?.message || mmRes?.reason || 'Demo mode');
    mastermind = buildFallbackMastermind(eventInput);
  }

  onAgentState('mastermind', 'done', `${mastermind.tasks.length} tasks assigned`);
  pushLog('mastermind', 1, mastermind.summary || `Assigned ${mastermind.tasks.length} tasks across schedule, budget, and checklist.`);

  // --- STEP 2 & 3: WORKHORSE <-> DEVIL'S ADVOCATE LOOP ---
  let currentPlan = null;
  let previousPlan = null;
  let critiqueIssues = [];
  let finalDevil = null;
  let round = 1;
  const allHistoricalIssues = [];
  const roundDiffs = [];

  for (let pass = 0; pass <= MAX_REVISION_ROUNDS; pass += 1) {
    round = pass + 1;
    onRound(round);

    // Workhorse
    onAgentState(
      'workhorse',
      'working',
      pass === 0
        ? 'Building schedule, INR split & checklist...'
        : `Revising plan to fix ${critiqueIssues.length} flagged issue(s)...`
    );
    if (stepDelayMs) await delay(stepDelayMs);

    const whPayload = {
      eventInput: enrichedInput,
      mastermindPlan: mastermind,
      revisionRound: round,
      previousPlan,
      critiqueIssues,
    };

    const whRes = await transport('workhorse', whPayload);
    let revisionSummary = '';
    if (whRes?.ok && whRes.data) {
      currentPlan = normalizePlanShape(whRes.data);
      revisionSummary = whRes.data.revisionSummary || '';
    } else {
      markDemo(whRes?.message || whRes?.reason || 'Demo mode');
      currentPlan = buildFallbackPlan(eventInput);
      revisionSummary =
        pass === 0
          ? 'Generated rule-based schedule, reconciled INR split, and T-minus checklist.'
          : 'Rebalanced budget and checklist deadlines to satisfy all deterministic validators.';
    }

    if (pass > 0 && previousPlan) {
      roundDiffs.push({
        round,
        summary: summarizeRoundDiff(previousPlan, currentPlan, revisionSummary),
      });
    }

    onAgentState(
      'workhorse',
      'done',
      `${currentPlan.schedule.length} slots · ${currentPlan.budget.length} budget lines · ${currentPlan.checklist.length} tasks`
    );
    pushLog(
      'workhorse',
      round,
      revisionSummary ||
        `Completed ${currentPlan.schedule.length} schedule slots, ${currentPlan.budget.length} budget categories, and ${currentPlan.checklist.length} checklist items.`
    );

    // Devil's Advocate Layer A (deterministic) + Layer B (AI critique)
    onAgentState('devil', 'working', 'Running 7 deterministic checks & risk audit...');
    if (stepDelayMs) await delay(stepDelayMs);

    const det = validatePlan(currentPlan, eventInput);
    onChecks(det.checks);

    let aiIssues = [];
    let aiVerdict = '';

    if (!isDemoMode) {
      const devilRes = await transport('devil', {
        eventInput: enrichedInput,
        plan: currentPlan,
        deterministicIssues: det.issues,
        round,
      });

      if (devilRes?.ok && devilRes.data) {
        aiVerdict = devilRes.data.verdict || '';
        aiIssues = (devilRes.data.issues || []).map((iss, idx) => {
          const sev = String(iss.severity || '').toLowerCase();
          return {
            id: `ai-r${round}-${idx}`,
            source: 'devil-ai',
            severity: ['critical', 'warning', 'info'].includes(sev) ? sev : 'warning',
            area: iss.area || 'operations',
            title: iss.title || 'Operational risk noted',
            detail: iss.detail || '',
            fixHint: iss.fixHint || '',
          };
        });
      } else {
        markDemo(devilRes?.message || devilRes?.reason || 'Demo mode');
        const fbDevil = buildFallbackDevilReview(currentPlan, eventInput);
        aiIssues = fbDevil.issues.filter((i) => i.source === 'devil-ai');
        aiVerdict = fbDevil.verdict;
      }
    } else {
      const fbDevil = buildFallbackDevilReview(currentPlan, eventInput);
      aiIssues = fbDevil.issues.filter((i) => i.source === 'devil-ai');
      aiVerdict = fbDevil.verdict;
    }

    const mergedIssues = [...det.issues, ...aiIssues];
    const criticalIssues = mergedIssues.filter((i) => i.severity === 'critical');
    const approved = criticalIssues.length === 0;
    const riskScore = computeRiskScore(mergedIssues);

    finalDevil = {
      approved,
      verdict:
        aiVerdict ||
        (approved
          ? 'All critical deterministic and domain checks passed.'
          : `Found ${criticalIssues.length} critical issue(s) blocking approval.`),
      deterministic: det,
      issues: mergedIssues,
      riskScore,
    };

    allHistoricalIssues.push({ round, issues: mergedIssues });

    if (approved) {
      onAgentState('devil', 'done', `Approved! Risk ${riskScore}/100`);
      pushLog(
        'devil',
        round,
        `APPROVED in Round ${round}: ${finalDevil.verdict} (Risk Score: ${riskScore}/100).`
      );
      break;
    }

    // Critical issues found
    if (pass < MAX_REVISION_ROUNDS) {
      onAgentState(
        'devil',
        'rejected',
        `Rejected (${criticalIssues.length} critical) — sending back!`
      );
      onRevision(round + 1, criticalIssues);
      pushLog(
        'devil',
        round,
        `REJECTED Round ${round} (${criticalIssues.length} critical): ${criticalIssues
          .map((c) => c.title)
          .join('; ')}. Sending back to Workhorse.`,
        { isRejection: true }
      );
      previousPlan = currentPlan;
      critiqueIssues = criticalIssues;
    } else {
      onAgentState(
        'devil',
        'rejected',
        `Max 2 revisions reached — ${criticalIssues.length} unresolved`
      );
      pushLog(
        'devil',
        round,
        `FINALIZED after maximum ${MAX_REVISION_ROUNDS} revision rounds with ${criticalIssues.length} unresolved critical issue(s) flagged honestly.`
      );
      break;
    }
  }

  // Compute resolved vs unresolved
  const finalIssueTitles = new Set((finalDevil?.issues || []).map((i) => i.title));
  const resolvedMap = new Map();
  for (let i = 0; i < allHistoricalIssues.length - 1; i += 1) {
    const entry = allHistoricalIssues[i];
    for (const iss of entry.issues) {
      if (!finalIssueTitles.has(iss.title) && !resolvedMap.has(iss.title)) {
        resolvedMap.set(iss.title, {
          ...iss,
          resolvedInRound: entry.round + 1,
        });
      }
    }
  }

  return {
    input: eventInput,
    mode: isDemoMode ? 'demo' : 'live',
    rounds: round,
    mastermind,
    plan: currentPlan,
    devil: finalDevil,
    riskScore: finalDevil?.riskScore ?? 20,
    resolvedIssues: Array.from(resolvedMap.values()),
    unresolvedIssues: finalDevil?.issues || [],
    roundDiffs,
    agentLog,
  };
}
