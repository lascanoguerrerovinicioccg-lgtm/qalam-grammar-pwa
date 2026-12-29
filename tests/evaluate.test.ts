import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import handler, { parseJsonObject, validateEvalPayload } from '../api/evaluate';
import { shouldInvokeLevel2 } from '../src/core/aiEvaluator';
import type { EvalResult, ExerciseTemplate } from '../src/types';

function makeMockRes() {
  let statusCode = 0;
  let body: unknown = null;
  return {
    res: {
      status(code: number) {
        statusCode = code;
        return {
          json(data: unknown) {
            body = data;
          },
        };
      },
    },
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
  };
}

describe('api/evaluate helpers', () => {
  it('parses raw and fenced JSON objects', () => {
    expect(parseJsonObject('{"status":"correct","score":95}')).toEqual({
      status: 'correct',
      score: 95,
    });
    expect(parseJsonObject('```json\n{"status":"partial","score":72}\n```')).toEqual({
      status: 'partial',
      score: 72,
    });
    expect(parseJsonObject('not json at all')).toBeNull();
  });

  it('validates and clamps semantic payloads', () => {
    const valid = validateEvalPayload({
      status: 'correct',
      score: 120,
      error_tags: ['aux_do_missing', ''],
      is_natural_alternative: true,
      corrected: 'Do you work here?',
      explanation_es: 'Alternativa natural válida.',
      suggested_rating: 4,
    });
    expect(valid).toEqual({
      status: 'correct',
      score: 100,
      error_tags: ['aux_do_missing'],
      is_natural_alternative: true,
      corrected: 'Do you work here?',
      explanation_es: 'Alternativa natural válida.',
      suggested_rating: 4,
    });
    expect(validateEvalPayload({ status: 'unknown', score: 50, explanation_es: 'x' })).toBeNull();
    expect(validateEvalPayload({ status: 'correct', score: 90, explanation_es: '' })).toBeNull();
  });
});

describe('api/evaluate handler fallback', () => {
  const prevOpenCode = process.env.OPENCODE_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.OPENCODE_API_KEY;
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (prevOpenCode === undefined) delete process.env.OPENCODE_API_KEY;
    else process.env.OPENCODE_API_KEY = prevOpenCode;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
  });

  it('rejects non-POST methods with 405', async () => {
    const m = makeMockRes();
    await handler({ method: 'GET' }, m.res);
    expect(m.getStatus()).toBe(405);
  });

  it('rejects missing fields with 400', async () => {
    const m = makeMockRes();
    await handler({ method: 'POST', body: { lang: 'en', promptEs: '', targetAnswer: '', userAnswer: '', ruleId: 'r1' } }, m.res);
    expect(m.getStatus()).toBe(400);
  });

  it('returns 503 with fallback flag when no API key is configured', async () => {
    const m = makeMockRes();
    await handler(
      {
        method: 'POST',
        body: {
          lang: 'en',
          promptEs: 'Pregunta si vive aquí',
          targetAnswer: 'Does he live here?',
          userAnswer: 'Does he live here',
          ruleId: 'en-do-does',
        },
      },
      m.res
    );
    expect(m.getStatus()).toBe(503);
    expect(m.getBody().fallback).toBe(true);
  });
});

describe('shouldInvokeLevel2', () => {
  const baseEx: ExerciseTemplate = {
    id: 'ex-1',
    ruleId: 'en-do-does',
    lang: 'en',
    level: 'A1',
    mode: 'production',
    promptEs: 'test',
    targetAnswer: 'Does he work here?',
    explanationEs: 'exp',
    errorTag: 'aux_do_does',
  };
  const baseEval: EvalResult = {
    status: 'partial',
    score: 78,
    normalizedInput: 'does he works here',
    corrected: 'Does he work here?',
    diffTokens: [],
    explanationEs: 'local',
    errorTag: 'aux_do_does',
    suggestedRating: 2,
  };

  it('triggers only on open-ended imperfect plausible answers', () => {
    expect(shouldInvokeLevel2(baseEx, baseEval)).toBe(true);
    expect(shouldInvokeLevel2({ ...baseEx, mode: 'transform' }, baseEval)).toBe(true);
    expect(shouldInvokeLevel2({ ...baseEx, mode: 'blocks' }, baseEval)).toBe(false);
    expect(shouldInvokeLevel2({ ...baseEx, mode: 'error_detective' }, baseEval)).toBe(false);
    expect(shouldInvokeLevel2(baseEx, { ...baseEval, status: 'correct', score: 100 })).toBe(false);
    expect(shouldInvokeLevel2(baseEx, { ...baseEval, status: 'incorrect', score: 10 })).toBe(false);
  });
});
