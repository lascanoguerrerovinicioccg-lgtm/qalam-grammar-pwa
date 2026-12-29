import type { ExerciseTemplate, GrammarRule } from '../../types';
import { PT_U1_EXERCISES, PT_U1_RULES } from './u1';
import { PT_U2_EXERCISES, PT_U2_RULES } from './u2';
import { PT_U3_EXERCISES, PT_U3_RULES } from './u3';
import { PT_U4_EXERCISES, PT_U4_RULES } from './u4';

export const PT_RULES: GrammarRule[] = [...PT_U1_RULES, ...PT_U2_RULES, ...PT_U3_RULES, ...PT_U4_RULES];
export const PT_EXERCISES: ExerciseTemplate[] = [...PT_U1_EXERCISES, ...PT_U2_EXERCISES, ...PT_U3_EXERCISES, ...PT_U4_EXERCISES];
