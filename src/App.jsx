import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import InputForm from './components/InputForm';
import WarRoom from './components/WarRoom';
import ResultsView from './components/ResultsView';
import { EXAMPLE_EVENT_INPUT } from './lib/constants';
import { getPrecomputedExamplePlan } from './lib/fallback';
import { runTriAgentOrchestration } from './lib/orchestrator';

const STORAGE_PLAN_KEY = 'ema_last_plan_v1';
const STORAGE_TASKS_KEY = 'ema_checked_tasks_v1';

const DEFAULT_FORM = {
  eventType: 'Wedding',
  customEventType: '',
  date: '2027-01-24',
  budgetINR: 1200000,
  guests: 250,
  city: 'Jaipur',
  theme: 'Royal Marigold & Lights',
  mustHaves: '',
};

const INITIAL_AGENT_STATES = {
  mastermind: { status: 'idle', note: 'Standing by to decompose event' },
  workhorse: { status: 'idle', note: 'Waiting for Mastermind tasks' },
  devil: { status: 'idle', note: 'Standing by for risk audit' },
};

export default function App() {
  const [view, setView] = useState('input'); // 'input' | 'warroom' | 'results'
  const [formInput, setFormInput] = useState(DEFAULT_FORM);

  // War room live state
  const [round, setRound] = useState(1);
  const [agentStates, setAgentStates] = useState(INITIAL_AGENT_STATES);
  const [logs, setLogs] = useState([]);
  const [checks, setChecks] = useState([]);
  const [revisionBanner, setRevisionBanner] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Results state
  const [result, setResult] = useState(null);
  const [checkedTasks, setCheckedTasks] = useState({});
  const [savedPlanExists, setSavedPlanExists] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PLAN_KEY);
      if (raw) setSavedPlanExists(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistResult = (planResult, tasksMap = {}) => {
    try {
      localStorage.setItem(STORAGE_PLAN_KEY, JSON.stringify(planResult));
      localStorage.setItem(STORAGE_TASKS_KEY, JSON.stringify(tasksMap));
      setSavedPlanExists(true);
    } catch {
      // ignore quota/private mode errors
    }
  };

  const handleLoadSavedPlan = () => {
    try {
      const rawPlan = localStorage.getItem(STORAGE_PLAN_KEY);
      const rawTasks = localStorage.getItem(STORAGE_TASKS_KEY);
      if (!rawPlan) return;
      const parsedPlan = JSON.parse(rawPlan);
      const parsedTasks = rawTasks ? JSON.parse(rawTasks) : {};
      setResult(parsedPlan);
      setFormInput(parsedPlan.input || DEFAULT_FORM);
      setCheckedTasks(parsedTasks);
      setIsDemoMode(parsedPlan.mode === 'demo');
      setLogs(parsedPlan.agentLog || []);
      setChecks(parsedPlan.devil?.deterministic?.checks || []);
      setRound(parsedPlan.rounds || 1);
      setView('results');
    } catch {
      setSavedPlanExists(false);
    }
  };

  const handleTryExample = () => {
    const sample = getPrecomputedExamplePlan();
    setFormInput(EXAMPLE_EVENT_INPUT);
    setResult(sample);
    setCheckedTasks({ 0: true, 1: true });
    setIsDemoMode(false);
    setLogs(sample.agentLog);
    setChecks(sample.devil?.deterministic?.checks || []);
    setRound(sample.rounds);
    setAgentStates({
      mastermind: { status: 'done', note: `${sample.mastermind.tasks.length} tasks assigned` },
      workhorse: { status: 'done', note: 'Completed 9 slots · 6 budget lines · 9 tasks' },
      devil: { status: 'done', note: `Approved! Risk ${sample.riskScore}/100` },
    });
    persistResult(sample, { 0: true, 1: true });
    setView('results');
  };

  const startWarRoom = async (validatedInput) => {
    setFormInput(validatedInput);
    setView('warroom');
    setIsRunning(true);
    setRunError(null);
    setResult(null);
    setCheckedTasks({});
    setRound(1);
    setLogs([]);
    setChecks([]);
    setRevisionBanner(null);
    setIsDemoMode(false);
    setAgentStates(INITIAL_AGENT_STATES);

    try {
      const finalOutput = await runTriAgentOrchestration(validatedInput, {
        onAgentState: (key, status, note) => {
          setAgentStates((prev) => ({
            ...prev,
            [key]: { status, note },
          }));
        },
        onLog: (entry) => {
          setLogs((prev) => [...prev, entry]);
        },
        onRound: (r) => setRound(r),
        onChecks: (chkList) => setChecks(chkList),
        onRevision: (targetRound, criticalIssues) => {
          setRevisionBanner({
            key: `${targetRound}-${Date.now()}`,
            targetRound,
            issues: criticalIssues,
          });
        },
        onDemoMode: (active) => {
          if (active) setIsDemoMode(true);
        },
      });

      setResult(finalOutput);
      persistResult(finalOutput, {});
      setIsRunning(false);
    } catch (err) {
      setIsRunning(false);
      setRunError(err?.message || 'Unexpected error while coordinating the agents.');
    }
  };

  const handleToggleTask = (idx) => {
    setCheckedTasks((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      if (result) persistResult(result, next);
      return next;
    });
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0B0F1A] text-slate-100">
      <div
        className="pointer-events-none fixed inset-x-0 -top-40 -z-10 h-96 opacity-40 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 25% 40%, rgba(139, 92, 246, 0.32), transparent 55%), radial-gradient(circle at 75% 30%, rgba(6, 182, 212, 0.25), transparent 50%)',
        }}
        aria-hidden="true"
      />

      <Navbar
        view={view}
        onNavigateInput={() => setView('input')}
        onNavigateResults={() => result && setView('results')}
        hasResults={Boolean(result)}
        isDemoMode={isDemoMode}
        isExampleMode={result?.mode === 'example'}
        savedPlanExists={savedPlanExists}
        onLoadSavedPlan={handleLoadSavedPlan}
      />

      <main className="pb-16">
        {view === 'input' && (
          <InputForm
            key={JSON.stringify(formInput)}
            initialForm={formInput}
            onSubmit={startWarRoom}
            onTryExample={handleTryExample}
          />
        )}

        {view === 'warroom' && (
          <WarRoom
            eventInput={formInput}
            round={round}
            agentStates={agentStates}
            logs={logs}
            checks={checks}
            revisionBanner={revisionBanner}
            isRunning={isRunning}
            error={runError}
            hasResult={Boolean(result)}
            onRetry={() => startWarRoom(formInput)}
            onViewResults={() => setView('results')}
          />
        )}

        {view === 'results' && result && (
          <ResultsView
            result={result}
            checkedTasks={checkedTasks}
            onToggleTask={handleToggleTask}
            onEditInput={() => setView('input')}
            onOpenWarRoom={() => setView('warroom')}
          />
        )}
      </main>
    </div>
  );
}
