import type { AppState, ExerciseTemplate, GrammarRule, LangCode, UnitDefinition } from '../types';
import { EN_EXERCISES, EN_RULES } from './seedsEn';
import { PT_EXERCISES, PT_RULES } from './seedsPtBR';
import { ARZ_EXERCISES, ARZ_RULES } from './seedsArz';
import { SEED_UNITS } from './units';

export const SEED_RULES: GrammarRule[] = [...EN_RULES, ...PT_RULES, ...ARZ_RULES];
export const SEED_EXERCISES: ExerciseTemplate[] = [...EN_EXERCISES, ...PT_EXERCISES, ...ARZ_EXERCISES];
export { SEED_UNITS };

export function getUnitsForLang(state: AppState, lang: LangCode): UnitDefinition[] {
  const base = SEED_UNITS.filter((u) => u.lang === lang).sort((a, b) => a.order - b.order);
  const custom = state.customRules.filter((r) => r.lang === lang);
  if (!custom.length) return base;
  return [
    ...base,
    {
      id: `${lang}-custom-unit`,
      lang,
      level: 'B1',
      order: 99,
      titleEs: 'Mis reglas propias',
      goalEs: 'Errores y estructuras reales que agregaste manualmente.',
      ruleIds: custom.map((c) => c.id),
    },
  ];
}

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
