import type { EvalResult, ExerciseTemplate } from '../types';

interface ApiEvalResponse {
  status: 'correct' | 'partial' | 'incorrect';
  score: number;
  error_tags?: string[];
  is_natural_alternative?: boolean;
  corrected?: string;
  explanation_es?: string;
  suggested_rating?: 1 | 2 | 3 | 4;
  provider?: 'opencode' | 'gemini';
}

export function shouldInvokeLevel2(ex: ExerciseTemplate, local: EvalResult): boolean {
  if (ex.mode !== 'production' && ex.mode !== 'transform') return false;
  if (local.status === 'correct' && local.score === 100) return false;
  return local.score >= 35;
}

export async function requestSemanticEval(
  ex: ExerciseTemplate,
  userAnswer: string,
  local: EvalResult,
  timeoutMs = 6000
): Promise<EvalResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch('/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        lang: ex.lang,
        promptEs: ex.promptEs,
        targetAnswer: ex.targetAnswer,
        userAnswer,
        ruleId: ex.ruleId,
      }),
    });
    if (!resp.ok) return null;

    const data = (await resp.json()) as ApiEvalResponse;
    if (
      (data.status !== 'correct' && data.status !== 'partial' && data.status !== 'incorrect') ||
      typeof data.score !== 'number' ||
      !data.explanation_es
    ) {
      return null;
    }

    const rating =
      data.suggested_rating === 1 ||
      data.suggested_rating === 2 ||
      data.suggested_rating === 3 ||
      data.suggested_rating === 4
        ? data.suggested_rating
        : local.suggestedRating;

    return {
      ...local,
      status: data.status,
      score: Math.max(0, Math.min(100, Math.round(data.score))),
      corrected: data.corrected?.trim() || local.corrected,
      explanationEs: data.explanation_es.trim(),
      errorTag: data.error_tags?.[0] || local.errorTag,
      isAlternative: Boolean(data.is_natural_alternative),
      suggestedRating: rating,
      evaluatedByAi: true,
      aiProvider: data.provider === 'opencode' || data.provider === 'gemini' ? data.provider : undefined,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
