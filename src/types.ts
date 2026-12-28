export type LangCode = 'en' | 'pt-BR' | 'arz';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2';

export type ExerciseMode = 'error_detective' | 'blocks' | 'transform' | 'production';

export type EvalStatus = 'correct' | 'partial' | 'incorrect';

export interface ScriptPrefs {
  showHarakat: boolean;
  showTransliteration: boolean;
  speechRate: number;
}

export interface ArabicText {
  vocalized: string;      // مع التشكيل (harakat)
  plain: string;          // بدون تشكيل (real-world text)
  translit: string;       // Latin transliteration (optional layer)
}

export interface ExerciseTemplate {
  id: string;
  ruleId: string;
  lang: LangCode;
  level: CefrLevel;
  mode: ExerciseMode;
  promptEs: string;
  sourceSentence?: string;
  sourceArabic?: ArabicText;
  wrongOptions?: string[];        // for error_detective choices (clickable tokens/phrases)
  blocks?: string[];              // for blocks mode (shuffled chips)
  targetAnswer: string;
  targetArabic?: ArabicText;
  acceptedVariants?: string[];    // alternative valid answers
  hintEs?: string;
  explanationEs: string;
  errorTag: string;
  isDiagnostic?: boolean;         // used in placement quiz
}

export interface GrammarRule {
  id: string;
  lang: LangCode;
  level: CefrLevel;
  titleEs: string;
  pattern: string;
  patternArabic?: ArabicText;
  ruleMiniEs: string;
  contrastEs: string;
  errorTag: string;
  exampleTarget: string;
  exampleArabic?: ArabicText;
  exampleEs: string;
  prerequisites?: string[];
  isCustom?: boolean;
}

export interface FsrsCardState {
  due: string;            // ISO date
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;          // 0 New, 1 Learning, 2 Review, 3 Relearning
  last_review?: string;
}

export interface RuleProgress {
  ruleId: string;
  lang: LangCode;
  card: FsrsCardState;
  attempts: number;
  correctCount: number;
  errorStreak: number;
  lastErrorTag?: string;
  updatedAt: string;
}

export interface AttemptLog {
  id: string;
  ruleId: string;
  exerciseId: string;
  lang: LangCode;
  mode: ExerciseMode;
  userAnswer: string;
  status: EvalStatus;
  errorTag?: string;
  rating: 1 | 2 | 3 | 4;
  createdAt: string;
}

export interface LanguageProfile {
  lang: LangCode;
  estimatedLevel: CefrLevel | null;
  diagnosticDone: boolean;
  dailyGoal: number;
  scriptPrefs: ScriptPrefs;
}

export interface DiffToken {
  text: string;
  type: 'ok' | 'remove' | 'add';
}

export interface EvalResult {
  status: EvalStatus;
  score: number;
  normalizedInput: string;
  corrected: string;
  correctedArabic?: ArabicText;
  diffTokens: DiffToken[];
  explanationEs: string;
  errorTag: string;
  isAlternative?: boolean;
  missingDiacriticsOnly?: boolean;
  suggestedRating: 1 | 2 | 3 | 4;
}

export interface AppState {
  activeLang: LangCode;
  theme: 'light' | 'dark';
  streakDays: number;
  lastStudyDate: string | null;
  todayCount: number;
  profiles: Record<LangCode, LanguageProfile>;
  progress: Record<string, RuleProgress>;
  customRules: GrammarRule[];
  customExercises: ExerciseTemplate[];
  attempts: AttemptLog[];
}

export interface LanguagePack {
  code: LangCode;
  name: string;
  nativeName: string;
  shortLabel: string;
  direction: 'ltr' | 'rtl';
  speechLang: string;
  badgeDesc: string;
  supportsTranslit: boolean;
  supportsHarakat: boolean;
  virtualKeys: string[];
  normalize: (input: string) => string;
  normalizeStrict?: (input: string) => string;
  tokenize: (text: string) => string[];
  checkAnswer: (input: string, ex: ExerciseTemplate) => EvalResult;
}
