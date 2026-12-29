import type { ExerciseTemplate, GrammarRule } from '../../types';
import { EN_U1_EXERCISES, EN_U1_RULES } from './u1';
import { EN_U2_EXERCISES, EN_U2_RULES } from './u2';
import { EN_U3_EXERCISES, EN_U3_RULES } from './u3';
import { EN_U4_EXERCISES, EN_U4_RULES } from './u4';

export const EN_RULES: GrammarRule[] = [...EN_U1_RULES, ...EN_U2_RULES, ...EN_U3_RULES, ...EN_U4_RULES];
export const EN_EXERCISES: ExerciseTemplate[] = [...EN_U1_EXERCISES, ...EN_U2_EXERCISES, ...EN_U3_EXERCISES, ...EN_U4_EXERCISES];
