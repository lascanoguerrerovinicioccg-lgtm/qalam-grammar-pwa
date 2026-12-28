import type { AppState, ExerciseTemplate, GrammarRule, LangCode } from '../types';
import { EN_EXERCISES, EN_RULES } from './seedsEn';
import { PT_EXERCISES, PT_RULES } from './seedsPtBR';
import { ARZ_EXERCISES, ARZ_RULES } from './seedsArz';

export const SEED_RULES: GrammarRule[] = [...EN_RULES, ...PT_RULES, ...ARZ_RULES];
export const SEED_EXERCISES: ExerciseTemplate[] = [...EN_EXERCISES, ...PT_EXERCISES, ...ARZ_EXERCISES];

export function getRulesForLang(state: AppState, lang: LangCode): GrammarRule[] {
  return [...SEED_RULES, ...state.customRules].filter((r) => r.lang === lang);
}

export function getExercisesForLang(state: AppState, lang: LangCode): ExerciseTemplate[] {
  return [...SEED_EXERCISES, ...state.customExercises].filter((e) => e.lang === lang);
}

export function getExercisesForRule(state: AppState, ruleId: string): ExerciseTemplate[] {
  return [...SEED_EXERCISES, ...state.customExercises].filter((e) => e.ruleId === ruleId);
}

export function getDiagnosticExercises(state: AppState, lang: LangCode): ExerciseTemplate[] {
  const order = { A1: 1, A2: 2, B1: 3, B2: 4 };
  return getExercisesForLang(state, lang)
    .filter((e) => e.isDiagnostic)
    .sort((a, b) => order[a.level] - order[b.level]);
}
