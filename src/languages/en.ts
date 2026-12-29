import type { EvalResult, ExerciseTemplate, LanguagePack } from '../types';
import { buildTokenDiff, levenshteinRatio } from '../core/diff';

const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bdoesn't\b/g, 'does not'],
  [/\bdon't\b/g, 'do not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bcan't\b/g, 'cannot'],
  [/\bwon't\b/g, 'will not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bhaven't\b/g, 'have not'],
  [/\bhasn't\b/g, 'has not'],
  [/\bhadn't\b/g, 'had not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bi'm\b/g, 'i am'],
  [/\bi've\b/g, 'i have'],
  [/\bi'll\b/g, 'i will'],
  [/\bi'd\b/g, 'i would'],
  [/\bit's\b/g, 'it is'],
  [/\bshe's\b/g, 'she is'],
  [/\bhe's\b/g, 'he is'],
  [/\bwe're\b/g, 'we are'],
  [/\bthey're\b/g, 'they are'],
  [/\byou're\b/g, 'you are'],
];

function normalizeEn(input: string): string {
  let s = input
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.,!?;:"()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [rx, rep] of CONTRACTIONS) s = s.replace(rx, rep);
  return s;
}

function tokenizeEn(text: string): string[] {
  return normalizeEn(text).split(' ').filter(Boolean);
}

function checkEn(input: string, ex: ExerciseTemplate): EvalResult {
  const normIn = normalizeEn(input);
  const normTarget = normalizeEn(ex.targetAnswer);
  const alts = (ex.acceptedVariants ?? []).map(normalizeEn);

  if (normIn === normTarget) {
    return {
      status: 'correct',
      score: 100,
      normalizedInput: normIn,
      corrected: ex.targetAnswer,
      diffTokens: tokenizeEn(ex.targetAnswer).map((t) => ({ text: t, type: 'ok' })),
      explanationEs: ex.explanationEs,
      errorTag: ex.errorTag,
      suggestedRating: 3,
    };
  }
  if (alts.includes(normIn)) {
    return {
      status: 'correct',
      score: 96,
      normalizedInput: normIn,
      corrected: ex.targetAnswer,
      diffTokens: tokenizeEn(input).map((t) => ({ text: t, type: 'ok' })),
      explanationEs: `Alternativa válida y natural. Forma de referencia: «${ex.targetAnswer}». ${ex.explanationEs}`,
      errorTag: ex.errorTag,
      isAlternative: true,
      suggestedRating: 3,
    };
  }
  const strictMcq = ex.mode === 'error_detective' || (ex.mode === 'cloze_dialogue' && Boolean(ex.wrongOptions?.length));
  const ratio = levenshteinRatio(normIn, normTarget);
  const diffTokens = buildTokenDiff(tokenizeEn(input), tokenizeEn(ex.targetAnswer));
  if (!strictMcq && ratio >= 0.84) {
    return {
      status: 'partial',
      score: Math.round(ratio * 100),
      normalizedInput: normIn,
      corrected: ex.targetAnswer,
      diffTokens,
      explanationEs: `Muy cerca (probable detalle menor o tipeo). ${ex.explanationEs}`,
      errorTag: ex.errorTag,
      suggestedRating: 2,
    };
  }
  return {
    status: 'incorrect',
    score: strictMcq ? 0 : Math.round(ratio * 100),
    normalizedInput: normIn,
    corrected: ex.targetAnswer,
    diffTokens,
    explanationEs: ex.explanationEs,
    errorTag: ex.errorTag,
    suggestedRating: 1,
  };
}

export const enPack: LanguagePack = {
  code: 'en',
  name: 'Inglés',
  nativeName: 'English',
  shortLabel: 'EN',
  direction: 'ltr',
  speechLang: 'en-US',
  badgeDesc: 'A2–B2 · Errores desde español',
  supportsTranslit: false,
  supportsHarakat: false,
  virtualKeys: ["'", '?'],
  normalize: normalizeEn,
  tokenize: tokenizeEn,
  checkAnswer: checkEn,
};
