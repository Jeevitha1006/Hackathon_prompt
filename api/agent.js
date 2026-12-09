import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_ROLES = new Set(['mastermind', 'workhorse', 'devil']);
const DEFAULT_MODEL = 'gemini-2.5-flash';
const REQUEST_TIMEOUT_MS = 22000;

const BACKUP_PROMPTS = {
  mastermind:
    'You are Mastermind. Break the event into tasks grouped as schedule, budget, checklist with id, group, title, owner, priority, dependencies. Return pure JSON { summary, tasks[] }.',
  workhorse:
    'You are Workhorse. Return pure JSON { revisionSummary, schedule[], budget[], checklist[] }. Budget percent must sum to 100, amountINR to total budget, Contingency >= 5%, no schedule overlaps, valid daysBeforeEvent.',
  devil:
    'You are Devil\'s Advocate. Audit the plan for missing items, unrealistic assumptions, and event-specific risks. Return pure JSON { verdict, issues: [{ severity, area, title, detail, fixHint }] }.',
};

function loadSystemPrompt(role) {
  try {
    const promptPath = path.join(process.cwd(), 'prompts', `${role}.md`);
    if (fs.existsSync(promptPath)) {
      return fs.readFileSync(promptPath, 'utf8');
    }
  } catch {
    // Fallback to embedded backup prompt
  }
  return BACKUP_PROMPTS[role];
}

export function stripCodeFences(rawText) {
  if (typeof rawText !== 'string') return '';
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

export function validateAgentShape(role, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, error: 'Root response is not a JSON object.' };
  }

  if (role === 'mastermind') {
    if (typeof data.summary !== 'string' || !Array.isArray(data.tasks) || data.tasks.length === 0) {
      return { valid: false, error: 'Mastermind requires summary and non-empty tasks[].' };
    }
    const validTasks = data.tasks.every(
      (t) => t && typeof t.id === 'string' && typeof t.title === 'string' && typeof t.group === 'string'
    );
    return validTasks ? { valid: true } : { valid: false, error: 'Invalid task item shape.' };
  }

  if (role === 'workhorse') {
    if (
      !Array.isArray(data.schedule) ||
      !Array.isArray(data.budget) ||
      !Array.isArray(data.checklist) ||
      data.schedule.length === 0 ||
      data.budget.length === 0 ||
      data.checklist.length === 0
    ) {
      return {
        valid: false,
        error: 'Workhorse requires non-empty schedule[], budget[], and checklist[].',
      };
    }
    return { valid: true };
  }

  if (role === 'devil') {
    if (typeof data.verdict !== 'string' || !Array.isArray(data.issues)) {
      return { valid: false, error: 'Devil requires verdict string and issues[] array.' };
    }
    return { valid: true };
  }

  return { valid: false, error: 'Unknown role.' };
}

async function callGeminiOnce({ apiKey, model, systemPrompt, payload, repairHint }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const userContent = repairHint
    ? `INPUT:\n${JSON.stringify(payload)}\n\nIMPORTANT REPAIR INSTRUCTION:\n${repairHint}`
    : JSON.stringify(payload);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userContent }],
          },
        ],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        ok: false,
        status: response.status,
        retryable: response.status === 429 || response.status >= 500,
        error: `Gemini HTTP ${response.status}: ${errText.slice(0, 180)}`,
      };
    }

    const body = await response.json();
    const text = body?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return { ok: true, text };
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      retryable: !isTimeout,
      error: isTimeout ? 'Gemini request timed out' : err?.message || 'Network failure',
    };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed. Use POST.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
    }
  }

  const { role, payload } = body || {};
  if (!ALLOWED_ROLES.has(role)) {
    return res.status(400).json({
      ok: false,
      error: 'Invalid agent role. Expected mastermind, workhorse, or devil.',
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return res.status(200).json({
      ok: false,
      fallbackRequired: true,
      reason: 'NO_API_KEY',
      message: 'GEMINI_API_KEY not configured. Running in Demo mode.',
    });
  }

  const systemPrompt = loadSystemPrompt(role);
  let lastError = 'Unknown error';
  let repairHint = '';

  // Attempt up to 2 tries (1 retry on 429, transient error, or malformed JSON)
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const callResult = await callGeminiOnce({
      apiKey,
      model,
      systemPrompt,
      payload,
      repairHint,
    });

    if (!callResult.ok) {
      lastError = callResult.error;
      if (attempt === 1 && callResult.retryable) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      break;
    }

    try {
      const cleaned = stripCodeFences(callResult.text);
      const parsed = JSON.parse(cleaned);
      const shape = validateAgentShape(role, parsed);
      if (shape.valid) {
        return res.status(200).json({
          ok: true,
          role,
          model,
          attempt,
          data: parsed,
        });
      }
      lastError = shape.error;
      repairHint = `Previous JSON failed schema validation (${shape.error}). Return valid JSON matching schema.`;
    } catch (parseErr) {
      lastError = `JSON parse error: ${parseErr.message}`;
      repairHint = 'Previous response was not valid JSON. Return pure JSON only with no markdown fences.';
    }
  }

  return res.status(200).json({
    ok: false,
    fallbackRequired: true,
    reason: 'GEMINI_UNAVAILABLE',
    message: lastError,
  });
}
