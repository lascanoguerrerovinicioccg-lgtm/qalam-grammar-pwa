import type { EvalResult, ExerciseTemplate, LanguagePack } from '../types';
import { buildTokenDiff, levenshteinRatio } from '../core/diff';

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizePtStrict(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,!?;:"()«»]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePt(input: string): string {
  return stripAccents(normalizePtStrict(input));
}

function tokenizePt(text: string): string[] {
  return normalizePtStrict(text).split(' ').filter(Boolean);
}

function checkPt(input: string, ex: ExerciseTemplate): EvalResult {
  const strictIn = normalizePtStrict(input);
  const strictTarget = normalizePtStrict(ex.targetAnswer);
  const strictAlts = (ex.acceptedVariants ?? []).map(normalizePtStrict);
  const looseIn = normalizePt(input);
  const looseTarget = normalizePt(ex.targetAnswer);
  const looseAlts = (ex.acceptedVariants ?? []).map(normalizePt);

  if (strictIn === strictTarget) {
    return {
      status: 'correct',
      score: 100,
      normalizedInput: strictIn,
      corrected: ex.targetAnswer,
      diffTokens: tokenizePt(ex.targetAnswer).map((t) => ({ text: t, type: 'ok' })),
      explanationEs: ex.explanationEs,
      errorTag: ex.errorTag,
      suggestedRating: 3,
    };
  }
  if (strictAlts.includes(strictIn)) {
    return {
      status: 'correct',
      score: 96,
      normalizedInput: strictIn,
      corrected: ex.targetAnswer,
      diffTokens: tokenizePt(input).map((t) => ({ text: t, type: 'ok' })),
      explanationEs: `Alternativa correcta en PT-BR. También puedes decir: «${ex.targetAnswer}».`,
      errorTag: ex.errorTag,
      isAlternative: true,
      suggestedRating: 3,
    };
  }
  if (looseIn === looseTarget || looseAlts.includes(looseIn)) {
    return {
      status: 'partial',
      score: 90,
      normalizedInput: strictIn,
      corrected: ex.targetAnswer,
      diffTokens: buildTokenDiff(tokenizePt(input), tokenizePt(ex.targetAnswer)),
      explanationEs: `Estructura correcta, revisa solo los acentos/cedilla (ej.: «${ex.targetAnswer}»). ${ex.explanationEs}`,
      errorTag: ex.errorTag,
      missingDiacriticsOnly: true,
      suggestedRating: 3,
    };
  }
  const strictMcq = ex.mode === 'error_detective' || (ex.mode === 'cloze_dialogue' && Boolean(ex.wrongOptions?.length));
  const ratio = levenshteinRatio(looseIn, looseTarget);
  const diffTokens = buildTokenDiff(tokenizePt(input), tokenizePt(ex.targetAnswer));
  if (!strictMcq && ratio >= 0.84) {
    return {
      status: 'partial',
      score: Math.round(ratio * 100),
      normalizedInput: strictIn,
      corrected: ex.targetAnswer,
      diffTokens,
      explanationEs: `Casi listo. Revisa contracciones o concordancia: ${ex.explanationEs}`,
      errorTag: ex.errorTag,
      suggestedRating: 2,
    };
  }
  return {
    status: 'incorrect',
    score: strictMcq ? 0 : Math.round(ratio * 100),
    normalizedInput: strictIn,
    corrected: ex.targetAnswer,
    diffTokens,
    explanationEs: ex.explanationEs,
    errorTag: ex.errorTag,
    suggestedRating: 1,
  };
}

export const ptBRPack: LanguagePack = {
  code: 'pt-BR',
  name: 'Portugués BR',
  nativeName: 'Português (BR)',
  shortLabel: 'PT-BR',
  direction: 'ltr',
  speechLang: 'pt-BR',
  badgeDesc: 'A1–B2 · Brasileño real',
  supportsTranslit: false,
  supportsHarakat: false,
  virtualKeys: ['ã', 'õ', 'ç', 'é', 'ê', 'á', 'â', 'í', 'ó', 'ô', 'ú'],
  normalize: normalizePt,
  normalizeStrict: normalizePtStrict,
  tokenize: tokenizePt,
  checkAnswer: checkPt,
};
