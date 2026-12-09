# Event Manager AI — Tri-Agent Event War Room

> **Problem Statement:** Planning an event means juggling the schedule, budget and tasks, and mistakes are easy to miss. Event Manager AI lets you enter the event type, date, budget (₹ INR) and guest count, and coordinates three specialized AI agents—**Mastermind**, **Workhorse**, and **Devil's Advocate**—to plan, verify, and revise your schedule, budget split, and T-minus checklist.

**Live Link:** `https://event-manager-ai.vercel.app` *(Deploy to Vercel & update with your live URL after setting `GEMINI_API_KEY` in the Vercel Dashboard)*

---

## Features

- **Validated Event Blueprint Intake:** Supports 8 event types (`Wedding`, `Birthday`, `Corporate Conference`, `Hackathon`, `College Fest`, `Product Launch`, `Baby Shower`, `Custom`), future-date validation (anchored to `2026-12-09`), Indian Rupee (`₹`) formatting, live cost-per-guest plausibility hint, and an instant **Try example** button.
- **Live Tri-Agent War Room:** Real-time client-orchestrated agent execution with colored agent cards (Mastermind violet, Workhorse cyan, Devil's Advocate orange-red), round counter, animated **"Sent Back for Revision"** banner, chat-style transcript (`aria-live="polite"`), and live 7-check guardrail scorecard.
- **Two-Layer Devil's Advocate Audit:**
  1. **Deterministic Validators (`src/lib/validators.js`)**: Budget sums to 100% and exact total INR, contingency >= 5%, zero schedule overlaps, checklist deadlines within `[today, eventDate]`, per-guest plausibility, catering share check, and non-empty sections.
  2. **AI Domain Critique (`/prompts/devil.md`)**: Flags missing must-haves, city/weather blind spots, and crowd/tech bottlenecks.
- **Automatic Revision Loop (Max 2 Revisions):** Any `critical` issue automatically sends the plan back to Workhorse with the exact issue list and tracks **What Changed Between Rounds**.
- **Interactive Results Dashboard:**
  - **Schedule:** Sequential run-of-show timeline with owners.
  - **Budget:** Hand-built animated SVG Donut chart, category cards, and a **What-If Budget Slider** that recalculates every category in exact INR live.
  - **Checklist:** T-minus phase grouping, real calendar dates, interactive checkboxes saved to `localStorage`, and an animated SVG progress ring.
  - **Risk Report:** Hand-built SVG Risk Gauge (0–100), 7 deterministic pass/fail checks, resolved vs. unresolved issues, round diffs, and full agent conversation log.
- **Zero-Failure Demo Mode & Calendar Export:** Gracefully falls back to rule-based event templates (`src/lib/fallback.js`) with a subtle **Demo mode** badge if `GEMINI_API_KEY` is missing, rate-limited, or offline, plus one-click `.ics` calendar export (`src/lib/calendar.js`).

---

## Architecture

```text
+-------------------------------------------------------------------+
|                     React + Vite Frontend                         |
|  [InputForm] ---> [WarRoom (Client Orchestrator)] ---> [Results]  |
|                         |           ^                             |
|   Step 1: mastermind    |           |  Layer A: deterministic     |
|   Step 2: workhorse  ---+           +-- validators.js (7 checks)  |
|   Step 3: devil      ---+           |  + fallback.js (Demo mode)  |
+-------------------------|-----------------------------------------+
                          | POST /api/agent { role, payload }
                          v
+-------------------------------------------------------------------+
|              Vercel Serverless Function (/api/agent.js)           |
|  - Loads /prompts/{mastermind|workhorse|devil}.md                 |
|  - Calls Gemini REST API (GEMINI_MODEL, default gemini-2.5-flash) |
|  - Strips code fences, validates JSON shape, retries once on 429  |
+-------------------------------------------------------------------+
```

---

## How the Three Agents Work

1. **Mastermind (`/prompts/mastermind.md`):** Receives the validated event blueprint and breaks it into 4–8 dependency-ordered tasks across `schedule`, `budget`, and `checklist`.
2. **Workhorse (`/prompts/workhorse.md`):** Executes every assigned task and outputs reconciled JSON (`schedule[]`, `budget[]`, `checklist[]`). On revision rounds, it receives `previousPlan` + Devil's Advocate's `critiqueIssues` and patches the exact flaws.
3. **Devil's Advocate (`/prompts/devil.md` + `/src/lib/validators.js`):** Runs 7 deterministic code checks plus an AI operational critique, assigning `critical`, `warning`, or `info` severity. Any `critical` issue forces a revision round back to Workhorse (up to 2 revision rounds; unresolved items after Round 3 are flagged honestly).

---

## Tech Stack & AI Tools Used

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, Lucide Icons, Space Grotesk & Inter fonts, hand-built SVG charts (`BudgetDonutSvg`, `ProgressRingSvg`, `RiskGaugeSvg`), plain CSS animations (`prefers-reduced-motion` compliant).
- **Backend:** Vercel Serverless Function (`/api/agent.js`) calling Google Gemini REST API (`gemini-2.5-flash` configurable via `GEMINI_MODEL`).
- **Testing:** Node.js built-in test runner (`node --test tests/*.test.js`).
- **AI Tools Used:** Gemini API (live multi-agent runtime) and Antigravity AI coding assistant (architecture, code generation, and test authoring).

---

## How It Was Built

Built iteratively across strict milestones on the `main` branch:
1. **M1:** Scaffolded Vite + React + Tailwind dark glassmorphism design system, `.gitignore`, `.env.example`, `PROMPTS.md`, and validated event intake form.
2. **M2:** Implemented deterministic validators, 8 event-type fallback templates with exact INR reconciliation, hand-built SVG charts, and the 4-tab Results UI.
3. **M3:** Authored the three agent prompt specs (`/prompts/*.md`), `/api/agent.js` with defensive JSON parsing + retry, client-side orchestrator, and live War Room UI.
4. **M4–M6:** Verified the 2-round revision loop with automated tests, added the What-If budget slider, `.ics` calendar export, `localStorage` persistence, and responsive/accessibility checks.
5. **M7–M8:** Finalized `README.md`, `PROMPTS.md`, and verification checks.

---

## 5 Key Prompts Used

1. **Master Hackathon Specification:** Defined the tri-agent problem statement, INR currency, 7 deterministic checks, War Room / Results states, and milestone roadmap (logged verbatim in `PROMPTS.md`).
2. **Mastermind System Prompt (`/prompts/mastermind.md`):** Structured JSON decomposition into `schedule`, `budget`, and `checklist` task graphs with owners, priorities, and dependencies.
3. **Workhorse System Prompt (`/prompts/workhorse.md`):** Enforced exact 100% / ₹ INR reconciliation, >= 5% contingency reserve, zero schedule overlaps, and targeted revision repair from `critiqueIssues`.
4. **Devil's Advocate System Prompt (`/prompts/devil.md`):** Instructed domain-level operational auditing (city curfews, Wi-Fi/power redundancy, must-haves) paired with deterministic validator results.
5. **Defensive Serverless Wrapper (`/api/agent.js`):** Prompted structured `responseMimeType: "application/json"` with code-fence stripping, schema validation, single retry on 429/malformed JSON, and graceful Demo-mode signaling.

---

## How to Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional — works in Demo mode without a key)
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY from Google AI Studio

# 3. Run unit tests
npm test

# 4. Run locally with Vercel API routes (/api/agent)
npx vercel dev

# Note: `npm run dev` starts Vite only (frontend runs in Demo mode without /api).
# To build production bundle:
npm run build
```

---

## Decisions & Limitations

### Key Engineering Decisions
- **Client-orchestrated agent steps:** Calling `POST /api/agent` once per agent step keeps live War Room progress responsive and avoids serverless timeout limits.
- **Hybrid deterministic + AI auditing:** Arithmetic, schedule overlaps, and date bounds are enforced by pure JavaScript (`src/lib/validators.js`) rather than trusting LLM math alone.
- **Zero-error Demo fallback:** When no `GEMINI_API_KEY` is configured or `/api/agent` is unreachable, `/api/agent` returns a structured `{ fallbackRequired: true }` signal so the UI smoothly transitions to rule-based generation with zero red console errors.

### Known Limitations
- Because `npm install` and Vercel CLI deployment could not be executed in the offline sandbox environment, `node_modules` installation, `npm run build`, and live Vercel deployment must be run in a network-enabled environment with your Vercel & Gemini credentials.
- Multi-day events are supported via `Day 1 HH:MM` / `Day 2 HH:MM` notation; complex parallel stage tracks are simplified into a single conflict-free main timeline.
- Schedule time parsing expects 24-hour `HH:MM` or `HH:MM AM/PM` formats.
