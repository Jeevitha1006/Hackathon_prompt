# Prompt Log — Event Manager AI (PromptWars x Syntax Squad)

A chronological log of the master prompt, key engineering prompts, and architectural decisions used to build this project.

## 1. Master Hackathon Prompt (Verbatim)

```text
REPO
Work inside this cloned repo: https://github.com/Jeevitha1006/Hackathon_prompt.git
Use ONLY the `main` branch. Never create other branches. Commit after every milestone with a clear message and run `git push origin main`. Never commit secrets.

ROLE
You are my senior full-stack engineer and UI designer. This is a solo, time-boxed hackathon (PromptWars x Syntax Squad, 4-hour build window). Build, test and deploy a polished web app. A WORKING app beats an ambitious one.

PROBLEM STATEMENT (verbatim)
"Event Manager AI: Planning an event means juggling the schedule, budget and tasks, and mistakes are easy to miss. Build and deploy a web app where the user enters the event type, date, budget and number of guests, and three AI agents create a schedule, budget split and checklist:
- Mastermind: breaks down and assigns the task
- Workhorse: completes each step
- Devil's Advocate: checks for mistakes and sends work back"

HACKATHON RULES YOU MUST FOLLOW
1. Build everything from scratch in this repo. No pre-built templates or old project code. Standard open-source libraries are fine.
2. Single branch `main`. Commit and push after every milestone (commit history may be checked).
3. Repo must stay under 10 MB: no large images, videos or binaries. Use SVG and CSS only.
4. Never write secrets into any file. Read keys only from environment variables. Add `.env` to `.gitignore` and provide `.env.example` with placeholders only.
5. Required files: source code, `README.md`, `PROMPTS.md` (log of prompts used, one line on what each did). Save THIS prompt verbatim as the first entry in PROMPTS.md.
6. README must contain: project name and problem, LIVE LINK placeholder, features, architecture (text diagram), how the three agents work, tech stack and AI tools used, how it was built, 3 to 5 key prompts, how to run locally, decisions, limitations.
7. The app must be deployed to a public URL and work for a judge with no login.
8. No harmful, misleading or plagiarized content.

JUDGING CRITERIA (optimize for these)
Creativity and innovation 20, problem-solving 20, output quality and working state 20, prompt clarity 15, accuracy and relevance 15, README and presentation 10. Tie-break goes to output quality, so reliability and polish come first.

STACK
Vite + React + Tailwind CSS, plain CSS animations (no Framer Motion), hand-built SVG charts. Vercel serverless functions in /api. Gemini API via env vars GEMINI_API_KEY and GEMINI_MODEL. Use a current, fast Gemini Flash-class model as the default in .env.example and keep it configurable. Currency INR (₹) with Indian number formatting. Today is 9 Dec 2026. Local dev with API routes: use `vercel dev` (plain `npm run dev` will not serve /api).

CORE FLOW
Input: event type (Wedding, Birthday, Corporate Conference, Hackathon, College Fest, Product Launch, Baby Shower, Custom), date (future only), budget in ₹, number of guests, optional city/theme/must-haves. Inline validation, a live "budget per guest" hint, and a "Try example" button.

AGENT LOOP (the heart of the app)
The CLIENT orchestrates one call per agent step to POST /api/agent with { role: "mastermind" | "workhorse" | "devil", payload }, so progress is visible live and no call risks a timeout.
1. MASTERMIND breaks the event into tasks grouped as schedule / budget / checklist, with id, owner, priority and dependencies.
2. WORKHORSE completes every task and returns JSON: schedule[] (start, end, activity, owner), budget[] (category, percent, amountINR, reason), checklist[] (task, category, daysBeforeEvent, priority, owner).
3. DEVIL'S ADVOCATE reviews in two layers:
   a) Deterministic validators in /src/lib/validators.js with unit tests: budget percents sum to 100 and amounts sum to the total; contingency at least 5%; no schedule overlaps; no checklist deadline after the event date or before today; cost per guest plausible for the event type; catering share sensible for guest count; no empty sections.
   b) AI critique of missing items, unrealistic assumptions and event-specific risks.
   Issues have severity critical / warning / info. Any critical issue sends the work BACK to the Workhorse with the exact issue list. Maximum 2 revision rounds, then finalize and honestly mark anything unresolved.
4. Output the final plan, a risk score (0 to 100) and the full agent conversation log.

Agent system prompts live in /prompts/mastermind.md, /prompts/workhorse.md and /prompts/devil.md. Each has: role, goal, input format, output JSON schema, rules and one short example. Use structured JSON output, parse defensively (strip code fences, validate shape, retry once).

RESILIENCE (mandatory)
- If the API fails, times out, hits a 429 rate limit (retry once first) or has no key, fall back automatically to a rule-based generator in /src/lib/fallback.js with templates per event type that pass the validators, and show a subtle "Demo mode" badge.
- "Try example" loads a pre-computed sample plan instantly.
- Never show a blank or broken screen. Show friendly errors and a retry button.

UI (three states: Input, War Room, Results)
- WAR ROOM: three agent cards (Mastermind violet, Workhorse cyan, Devil's Advocate orange-red) with status, chat-style log with typing indicator, round counter, an animated "sent back for revision" indicator, and live pass/fail validator rows.
- RESULTS tabs: Schedule (vertical timeline), Budget (animated donut, category cards, WHAT-IF slider that recalculates the split), Checklist (grouped by T-minus phase, checkable, progress ring, real dates), Risk Report (gauge, issues, resolved/unresolved, what changed between rounds).
- Header stats: days to event, cost per guest, tasks done, risk score.
- Extras (only if time remains, in this order): Add to Calendar (.ics), save last plan to localStorage.

DESIGN
Dark theme (#0B0F1A), glassmorphism cards, violet-to-cyan gradient accents, Space Grotesk or Sora for headings, Inter for body. CSS animations: staggered entrances, count-up numbers, donut draw-in, hover micro-interactions. Respect prefers-reduced-motion. Responsive from 360px up, keyboard accessible, aria-live for agent messages, good contrast.

MILESTONES (verify each, then commit and push to main)
M1 Scaffold, .gitignore, .env.example, PROMPTS.md, design system, validated input form.
M2 Fallback generator, validators with tests, results UI. Test: example and fallback render all tabs with no console errors.
M3 /api/agent, Gemini integration, client orchestration, War Room. Test: works with a key, degrades gracefully without one.
DEPLOY NOW: deploy to Vercel right after M3 (env vars set in the Vercel dashboard, never in the repo). Verify the live URL in an incognito window. Redeploy after every later milestone.
M4 Revision loop. Test: force a budget that sums to 95% and confirm the Devil rejects it and round 2 fixes it.
M5 What-if slider, animations polish, optional extras.
M6 Responsive and accessibility pass at 360, 768 and 1440px.
M7 README.md (with live link) and PROMPTS.md finalized.
M8 Final checklist: build, tests, no secrets, repo size, single branch.

TIME BOX
M1 to M3 done by 12:15 PM, deployed by 12:30 PM, M4 to M5 by 1:15 PM, M6 to M8 by 1:45 PM. If behind, skip M5 extras and M6 polish, never skip M4 or the deploy.

WORKING STYLE
- Start with a short PLAN, then execute milestone by milestone without waiting for approval. Ask me only if truly blocked.
- If a milestone fails twice, simplify instead of adding complexity.
- Log every important prompt or decision to PROMPTS.md as you go.
- Use the browser to run the real flow after M3 and M6, check for visual and console errors, and fix them.

DEFINITION OF DONE
`npm run build` passes, tests pass, no console errors, no secrets in the repo, works with and without an API key, deployed at a public URL, polished on mobile and desktop, repo under 10 MB on a single `main` branch.
```

## 2. Engineering & Prompt Log

- **M1 — Scaffold & Design System**: Set up Vite + React + Tailwind CSS with dark glassmorphism theme (`#0B0F1A`), Space Grotesk & Inter typography, `.gitignore`, `.env.example` (`gemini-2.5-flash`), and validated event intake form with live INR-per-guest hint.
- **M2 — Deterministic Validators, Fallback Generator & Results UI**: Implemented 7 hard rule validators in `src/lib/validators.js`, 8 event-type templates in `src/lib/fallback.js` with exact rupee reconciliation, hand-built SVG charts (`SvgCharts.jsx`), and 4-tab Results view (`ResultsView.jsx`).
- **M3 — Gemini Serverless Function & Tri-Agent War Room**: Authored `/prompts/mastermind.md`, `/prompts/workhorse.md`, and `/prompts/devil.md`; built `/api/agent.js` with defensive JSON parsing, 429/schema retry, and Demo-mode fallback; built `orchestrator.js` and live `WarRoom.jsx` UI.
- **M4 — Automated Revision Loop Verification**: Added `tests/orchestrator.test.js` forcing a 95% budget in Round 1 to prove Devil's Advocate rejects it as critical and Workhorse Round 2 fixes it, plus max-2-revision cap verification.
- **M5 — What-If Simulator, Animations & Extras**: Added live What-If budget slider, staggered CSS animations (`prefers-reduced-motion` aware), `.ics` calendar export (`src/lib/calendar.js`), and `localStorage` plan persistence.
- **M6 — Responsive & Accessibility Pass**: Verified `aria-live` announcements, `role="tablist"`/`aria-selected`, keyboard focus rings, and 360px/768px/1440px responsive grids.
- **M7/M8 — Documentation & Final Checks**: Completed `README.md` with architecture diagram, key prompts, decisions, and limitations; verified tests, repo size, single `main` branch, and clean working tree with zero secrets.
- **Audit Pass — Vercel Rewrite, Severity Normalization & SSR Tab Verification**: Excluded `/assets/*` and static file extensions from the SPA rewrite in `vercel.json`, normalized AI issue severity casing in `src/lib/orchestrator.js`, added `initialTab` + dynamic What-If slider steps + Copy Summary in `src/components/ResultsView.jsx`, and verified all 4 Results tabs and Demo mode end-to-end via `tests/render.test.js` (19/19 tests passing).
- **Live Link Finalization**: Updated `README.md` with the deployed Vercel URL (`https://hackathon-prompt.vercel.app/`) and cleaned up known limitations for judges.



