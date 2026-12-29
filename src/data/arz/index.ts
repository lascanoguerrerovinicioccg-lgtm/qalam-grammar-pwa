import type { ExerciseTemplate, GrammarRule } from '../../types';
import { ARZ_U1_EXERCISES, ARZ_U1_RULES } from './u1';
import { ARZ_U2_EXERCISES, ARZ_U2_RULES } from './u2';
import { ARZ_U3_EXERCISES, ARZ_U3_RULES } from './u3';
import { ARZ_U4_EXERCISES, ARZ_U4_RULES } from './u4';

export const ARZ_RULES: GrammarRule[] = [...ARZ_U1_RULES, ...ARZ_U2_RULES, ...ARZ_U3_RULES, ...ARZ_U4_RULES];
export const ARZ_EXERCISES: ExerciseTemplate[] = [...ARZ_U1_EXERCISES, ...ARZ_U2_EXERCISES, ...ARZ_U3_EXERCISES, ...ARZ_U4_EXERCISES];
