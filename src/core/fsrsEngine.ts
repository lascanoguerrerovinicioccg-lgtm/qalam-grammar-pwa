import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';
import type {
  AppState,
  CefrLevel,
  ExerciseTemplate,
  FsrsCardState,
  LangCode,
  RuleProgress,
} from '../types';
import { getExercisesForLang, getRulesForLang } from '../data';

const scheduler = fsrs({
  request_retention: 0.9,
  enable_fuzz: true,
});

export function toCardState(card: Card): FsrsCardState {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps ?? 0,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
  };
}

export function fromCardState(raw: FsrsCardState): Card {
  return {
    ...raw,
    due: new Date(raw.due),
    last_review: raw.last_review ? new Date(raw.last_review) : undefined,
  } as Card;
}

export function newRuleProgress(ruleId: string, lang: LangCode): RuleProgress {
  const now = new Date();
  return {
    ruleId,
    lang,
    card: toCardState(createEmptyCard(now)),
    attempts: 0,
    correctCount: 0,
    errorStreak: 0,
    updatedAt: now.toISOString(),
  };
}

export function previewIntervals(progress: RuleProgress | undefined): Record<1 | 2 | 3 | 4, string> {
  const now = new Date();
  const card = progress ? fromCardState(progress.card) : createEmptyCard(now);
  const record = scheduler.repeat(card, now);
  return {
    1: formatDelta(record[Rating.Again].card.due, now),
    2: formatDelta(record[Rating.Hard].card.due, now),
    3: formatDelta(record[Rating.Good].card.due, now),
    4: formatDelta(record[Rating.Easy].card.due, now),
  };
}

function formatDelta(due: Date, now: Date): string {
  const mins = Math.max(1, Math.round((due.getTime() - now.getTime()) / 60000));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h`;
  const days = Math.round(hrs / 24);
  if (days < 14) return `${days} d`;
  if (days < 60) return `${Math.round(days / 7)} sem`;
  return `${Math.round(days / 30)} m`;
}

export function applyFsrsReview(
  existing: RuleProgress | undefined,
  ruleId: string,
  lang: LangCode,
  rating: 1 | 2 | 3 | 4,
  errorTag?: string
): RuleProgress {
  const now = new Date();
  const base = existing ?? newRuleProgress(ruleId, lang);
  const card = fromCardState(base.card);
  const grade = rating as Grade;
  const next = scheduler.repeat(card, now)[grade].card;
  const isPass = rating >= 3;

  return {
    ...base,
    card: toCardState(next),
    attempts: base.attempts + 1,
    correctCount: base.correctCount + (isPass ? 1 : 0),
    errorStreak: isPass ? 0 : base.errorStreak + 1,
    lastErrorTag: isPass ? base.lastErrorTag : errorTag ?? base.lastErrorTag,
    updatedAt: now.toISOString(),
  };
}

export function isDue(progress: RuleProgress | undefined, now = new Date()): boolean {
  if (!progress) return false;
  return new Date(progress.card.due).getTime() <= now.getTime();
}

export function getDueRulesCount(state: AppState, lang: LangCode): number {
  const rules = getRulesForLang(state, lang);
  const now = new Date();
  return rules.filter((r) => {
    const p = state.progress[r.id];
    return Boolean(p && (p.errorStreak > 0 || isDue(p, now)));
  }).length;
}

export function getWeakSpots(state: AppState, lang: LangCode, limit = 5): RuleProgress[] {
  return getRulesForLang(state, lang)
    .map((r) => state.progress[r.id])
    .filter((p): p is RuleProgress => Boolean(p && (p.card.lapses > 0 || p.errorStreak > 0 || (p.attempts > 0 && p.correctCount / p.attempts < 0.75))))
    .sort((a, b) => b.errorStreak * 3 + b.card.lapses * 2 - (a.errorStreak * 3 + a.card.lapses * 2) || a.card.stability - b.card.stability)
    .slice(0, limit);
}

export function buildSessionQueue(
  state: AppState,
  lang: LangCode,
  maxItems = 8,
  targetRuleId?: string
): ExerciseTemplate[] {
  const allEx = getExercisesForLang(state, lang);
  if (targetRuleId) {
    const matching = allEx.filter((e) => e.ruleId === targetRuleId);
    return matching.length ? matching : allEx.slice(0, 3);
  }

  const now = new Date();
  const rules = getRulesForLang(state, lang);
  const errorRules = rules
    .filter((r) => (state.progress[r.id]?.errorStreak ?? 0) > 0)
    .sort((a, b) => (state.progress[b.id]?.errorStreak ?? 0) - (state.progress[a.id]?.errorStreak ?? 0));
  const dueRules = rules.filter((r) => isDue(state.progress[r.id], now));
  const newRules = rules.filter((r) => !state.progress[r.id]);

  // Prioritize active error rules, then due rules, then up to 3 new rules
  const orderedRules = [
    ...errorRules,
    ...dueRules.sort(
      (a, b) =>
        new Date(state.progress[a.id]!.card.due).getTime() - new Date(state.progress[b.id]!.card.due).getTime()
    ),
    ...newRules.slice(0, 3),
    ...rules,
  ];

  const seenRules = new Set<string>();
  const queue: ExerciseTemplate[] = [];
  for (const rule of orderedRules) {
    if (queue.length >= maxItems) break;
    if (seenRules.has(rule.id)) continue;
    seenRules.add(rule.id);
    const pool = allEx.filter((e) => e.ruleId === rule.id);
    if (!pool.length) continue;
    // Rotate away from non-diagnostic practice when available
    const preferred = pool.filter((e) => !e.isDiagnostic);
    const pickPool = preferred.length ? preferred : pool;
    const pick = pickPool[(state.progress[rule.id]?.attempts ?? 0) % pickPool.length];
    queue.push(pick);
  }
  return queue;
}

export function estimateCefrLevel(
  lang: LangCode,
  outcomes: Array<{ level: CefrLevel; ok: boolean }>
): CefrLevel {
  const levels: CefrLevel[] = lang === 'arz' ? ['A1', 'A2'] : ['A1', 'A2', 'B1', 'B2'];
  let best: CefrLevel = 'A1';
  for (const lvl of levels) {
    const items = outcomes.filter((o) => o.level === lvl);
    if (!items.length) continue;
    const rate = items.filter((o) => o.ok).length / items.length;
    if (rate >= 0.5 && lvl === 'A1') best = 'A1';
    if (rate >= 0.75 && lvl !== 'A1') best = lvl;
    else if (rate < 0.5) break;
  }
  return best;
}
