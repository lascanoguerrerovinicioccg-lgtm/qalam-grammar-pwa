/**
 * Vercel Serverless Function — Level-2 Semantic Grammar Evaluator.
 * Supports OpenCode Console / Zen (OpenAI-compatible) as primary free-tier option
 * and optional Gemini fallback. Keeps API keys strictly server-side.
 */
interface EvalRequestBody {
  lang: 'en' | 'pt-BR' | 'arz';
  promptEs: string;
  targetAnswer: string;
  userAnswer: string;
  ruleId: string;
}

export interface SemanticEvalPayload {
  status: 'correct' | 'partial' | 'incorrect';
  score: number;
  error_tags: string[];
  is_natural_alternative: boolean;
  corrected: string;
  explanation_es: string;
  suggested_rating: 1 | 2 | 3 | 4;
}

const DEFAULT_OPENCODE_URL = 'https://opencode.ai/inference/openai/v1/chat/completions';
const DEFAULT_OPENCODE_MODEL = 'nemotron-3-ultra-free';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const REQUEST_TIMEOUT_MS = 5500;

export function parseJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function validateEvalPayload(raw: unknown): SemanticEvalPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const status = obj.status;
  if (status !== 'correct' && status !== 'partial' && status !== 'incorrect') return null;

  const rawScore = typeof obj.score === 'number' && Number.isFinite(obj.score) ? obj.score : null;
  if (rawScore === null) return null;
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  const error_tags = Array.isArray(obj.error_tags)
    ? obj.error_tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 5)
    : [];

  const is_natural_alternative = Boolean(obj.is_natural_alternative);
  const corrected = typeof obj.corrected === 'string' ? obj.corrected.trim() : '';
  const explanation_es = typeof obj.explanation_es === 'string' ? obj.explanation_es.trim() : '';
  if (!explanation_es) return null;

  const r = obj.suggested_rating;
  const suggested_rating: 1 | 2 | 3 | 4 =
    r === 1 || r === 2 || r === 3 || r === 4
      ? r
      : status === 'correct'
        ? 3
        : status === 'partial'
          ? 2
          : 1;

  return {
    status,
    score,
    error_tags,
    is_natural_alternative,
    corrected,
    explanation_es,
    suggested_rating,
  };
}

function buildSystemPrompt(body: EvalRequestBody): string {
  return `You are a concise grammar evaluator for a Spanish speaker learning ${body.lang}.
Evaluate userAnswer against targetAnswer for prompt "${body.promptEs}" (rule: ${body.ruleId}).
Accept natural, grammatically correct alternatives in the target dialect (pt-BR: Brazilian only; arz: Cairo Egyptian Arabic only).
Return strict JSON only, with no markdown fences:
{"status":"correct"|"partial"|"incorrect","score":0-100,"error_tags":[string],"is_natural_alternative":boolean,"corrected":string,"explanation_es":string (max 2 sentences),"suggested_rating":1|2|3|4}.`;
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenCode(
  body: EvalRequestBody,
  apiKey: string
): Promise<{ payload?: SemanticEvalPayload; freeTierRestricted?: boolean; error?: string; model: string }> {
  const url = process.env.OPENCODE_BASE_URL || DEFAULT_OPENCODE_URL;
  const model = process.env.OPENCODE_MODEL || DEFAULT_OPENCODE_MODEL;
  const resp = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      messages: [
        { role: 'system', content: buildSystemPrompt(body) },
        { role: 'user', content: `Target: ${body.targetAnswer}\nUser: ${body.userAnswer}` },
      ],
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    const freeTierRestricted =
      (resp.status === 403 || resp.status === 429) &&
      /FreeTierError|FreeUsageLimitError|free[- ]tier|free usage limit|require OpenCode/i.test(errText);
    return {
      freeTierRestricted,
      error: `OpenCode HTTP ${resp.status}`,
      model,
    };
  }

  const json = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = json.choices?.[0]?.message?.content ?? '';
  const payload = validateEvalPayload(parseJsonObject(rawText));
  if (!payload) return { error: 'Invalid OpenCode JSON payload', model };
  return { payload, model };
}

async function callGemini(
  body: EvalRequestBody,
  apiKey: string
): Promise<{ payload?: SemanticEvalPayload; error?: string; model: string }> {
  const model = process.env.EVAL_MODEL || DEFAULT_GEMINI_MODEL;
  const resp = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${buildSystemPrompt(body)}\nTarget: ${body.targetAnswer}\nUser: ${body.userAnswer}` }],
          },
        ],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
      }),
    }
  );

  if (!resp.ok) {
    return { error: `Gemini HTTP ${resp.status}`, model };
  }

  const json = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const payload = validateEvalPayload(parseJsonObject(rawText));
  if (!payload) return { error: 'Invalid Gemini JSON payload', model };
  return { payload, model };
}

export default async function handler(
  req: { method?: string; body?: EvalRequestBody },
  res: { status: (code: number) => { json: (data: unknown) => void } }
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const body = req.body;
  if (!body?.userAnswer || !body?.targetAnswer || !body?.lang) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  const opencodeKey = process.env.OPENCODE_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!opencodeKey && !geminiKey) {
    res.status(503).json({
      fallback: true,
      error: 'not_configured',
      message: 'Level-2 evaluator not configured (set OPENCODE_API_KEY or GEMINI_API_KEY in Vercel).',
    });
    return;
  }

  try {
    let opencodeFreeTierBlocked = false;
    let lastError = 'Evaluator request failed';

    if (opencodeKey) {
      const oc = await callOpenCode(body, opencodeKey);
      if (oc.payload) {
        res.status(200).json({ ...oc.payload, provider: 'opencode', model: oc.model });
        return;
      }
      opencodeFreeTierBlocked = Boolean(oc.freeTierRestricted);
      lastError = oc.error || lastError;
    }

    if (geminiKey) {
      const gm = await callGemini(body, geminiKey);
      if (gm.payload) {
        res.status(200).json({ ...gm.payload, provider: 'gemini', model: gm.model });
        return;
      }
      lastError = gm.error || lastError;
    }

    if (opencodeFreeTierBlocked) {
      res.status(403).json({
        fallback: true,
        error: 'opencode_free_tier_restricted',
        message:
          'OpenCode free-tier models restrict direct serverless API calls (403 FreeTierError). Using deterministic Level-1 evaluation.',
      });
      return;
    }

    res.status(502).json({ fallback: true, error: lastError });
  } catch (err) {
    res.status(502).json({ fallback: true, error: 'Evaluator request failed', detail: String(err) });
  }
}
