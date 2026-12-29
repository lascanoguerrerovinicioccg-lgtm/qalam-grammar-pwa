import type { EvalResult, ExerciseTemplate, LanguagePack } from '../types';
import { buildTokenDiff, levenshteinRatio } from '../core/diff';

/**
 * Normalización inspirada en CAMeL Tools (camel_tools/utils/dediac.py & normalize.py):
 * - Elimina tashkeel / harakat (U+064B..U+065F, U+0670) y tatweel (U+0640)
 * - Unifica variantes de Alif (أ إ آ ٱ -> ا), ta marbuta (ة -> ه), alif maqsura (ى -> ي)
 * - Acepta también transliteración latina en modo escritura si no hay teclado árabe.
 */
const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;
const ARABIC_PUNCT = /[.,!?;:،؟؛"()\-]/g;

export function stripArabicDiacritics(input: string): string {
  return input.replace(ARABIC_DIACRITICS, '');
}

function normalizeArz(input: string): string {
  const s = stripArabicDiacritics(input)
    .toLowerCase()
    .replace(ARABIC_PUNCT, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/['’`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

function normalizeTranslit(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,!?;:"()\-]/g, '')
    .replace(/[āáà]/g, 'a')
    .replace(/[īíì]/g, 'i')
    .replace(/[ūúù]/g, 'u')
    .replace(/[ēéè]/g, 'e')
    .replace(/[ōóò]/g, 'o')
    .replace(/['’`ʼ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasArabicChars(input: string): boolean {
  return /[\u0600-\u06FF]/.test(input);
}

function tokenizeArz(text: string): string[] {
  return stripArabicDiacritics(text)
    .replace(ARABIC_PUNCT, '')
    .split(/\s+/)
    .filter(Boolean);
}

function checkArz(input: string, ex: ExerciseTemplate): EvalResult {
  const userIsArabic = hasArabicChars(input);
  const arabicTarget = ex.targetArabic?.plain ?? ex.targetAnswer;
  const translitTarget = ex.targetArabic?.translit ?? '';

  if (!userIsArabic && translitTarget) {
    const tIn = normalizeTranslit(input);
    const tGoal = normalizeTranslit(translitTarget);
    const tAlts = (ex.acceptedVariants ?? []).map(normalizeTranslit);
    if (tIn === tGoal || tAlts.includes(tIn)) {
      return {
        status: 'correct',
        score: 96,
        normalizedInput: tIn,
        corrected: arabicTarget,
        correctedArabic: ex.targetArabic,
        diffTokens: [{ text: ex.targetArabic?.vocalized ?? arabicTarget, type: 'ok' }],
        explanationEs: `Transliteración correcta. En escritura egipcia: ${ex.explanationEs}`,
        errorTag: ex.errorTag,
        isAlternative: true,
        suggestedRating: 3,
      };
    }
    const r = levenshteinRatio(tIn, tGoal);
    return {
      status: r >= 0.8 ? 'partial' : 'incorrect',
      score: Math.round(r * 100),
      normalizedInput: tIn,
      corrected: arabicTarget,
      correctedArabic: ex.targetArabic,
      diffTokens: buildTokenDiff(tIn.split(' ').filter(Boolean), tGoal.split(' ').filter(Boolean)),
      explanationEs: ex.explanationEs,
      errorTag: ex.errorTag,
      suggestedRating: r >= 0.8 ? 2 : 1,
    };
  }

  const normIn = normalizeArz(input);
  const normTarget = normalizeArz(arabicTarget);
  const normAlts = (ex.acceptedVariants ?? []).map(normalizeArz);

  if (normIn === normTarget) {
    return {
      status: 'correct',
      score: 100,
      normalizedInput: normIn,
      corrected: arabicTarget,
      correctedArabic: ex.targetArabic,
      diffTokens: tokenizeArz(arabicTarget).map((t) => ({ text: t, type: 'ok' })),
      explanationEs: ex.explanationEs,
      errorTag: ex.errorTag,
      suggestedRating: 3,
    };
  }
  if (normAlts.includes(normIn)) {
    return {
      status: 'correct',
      score: 96,
      normalizedInput: normIn,
      corrected: arabicTarget,
      correctedArabic: ex.targetArabic,
      diffTokens: tokenizeArz(input).map((t) => ({ text: t, type: 'ok' })),
      explanationEs: `Alternativa correcta en árabe egipcio. ${ex.explanationEs}`,
      errorTag: ex.errorTag,
      isAlternative: true,
      suggestedRating: 3,
    };
  }

  const strictMcq = ex.mode === 'error_detective' || (ex.mode === 'cloze_dialogue' && Boolean(ex.wrongOptions?.length));
  const ratio = levenshteinRatio(normIn, normTarget);
  const diffTokens = buildTokenDiff(tokenizeArz(input), tokenizeArz(arabicTarget));
  const isPartial = !strictMcq && ratio >= 0.78;
  return {
    status: isPartial ? 'partial' : 'incorrect',
    score: strictMcq ? 0 : Math.round(ratio * 100),
    normalizedInput: normIn,
    corrected: arabicTarget,
    correctedArabic: ex.targetArabic,
    diffTokens,
    explanationEs: ex.explanationEs,
    errorTag: ex.errorTag,
    suggestedRating: isPartial ? 2 : 1,
  };
}

export const arzPack: LanguagePack = {
  code: 'arz',
  name: 'Árabe Egipcio',
  nativeName: 'مصري',
  shortLabel: 'ARZ',
  direction: 'rtl',
  speechLang: 'ar-EG',
  badgeDesc: 'A1–A2 · Masry hablado',
  supportsTranslit: true,
  supportsHarakat: true,
  virtualKeys: ['ب', 'م', 'ش', 'ه', 'ع', 'ح', 'خ', 'غ', 'ق', 'ة', 'ى', '؟'],
  normalize: normalizeArz,
  tokenize: tokenizeArz,
  checkAnswer: checkArz,
};
