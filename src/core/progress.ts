import type {
  AppState,
  CefrLevel,
  GrammarRule,
  LangCode,
  MasteryStage,
  RuleProgress,
  UnitDefinition,
} from '../types';
import { getRulesForLang, getUnitsForLang } from '../data';
import { todayStamp } from './storage';

export const STAGE_LABELS: Record<MasteryStage, string> = {
  new: 'Sin empezar',
  learning: 'Aprendiendo',
  consolidating: 'Consolidando',
  mastered: 'Dominada',
};

export function classifyMastery(progress: RuleProgress | undefined): MasteryStage {
  if (!progress || progress.attempts === 0) return 'new';
  if (progress.errorStreak > 0 || progress.correctCount < 2) return 'learning';
  if (progress.card.stability >= 7 && progress.card.state === 2 && progress.errorStreak === 0) {
    return 'mastered';
  }
  return 'consolidating';
}

export function stageScoreWeight(stage: MasteryStage): number {
  if (stage === 'mastered') return 1;
  if (stage === 'consolidating') return 0.65;
  if (stage === 'learning') return 0.3;
  return 0;
}

/** Local-calendar streak (avoids UTC midnight resets, inspired by sartaj1995/arabic-tutor). */
export function computeLocalStreak(activityDates: Set<string>, now = new Date()): number {
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activityDates.has(todayStamp(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (activityDates.has(todayStamp(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface LevelProgressSummary {
  level: CefrLevel;
  total: number;
  newCount: number;
  learningCount: number;
  consolidatingCount: number;
  masteredCount: number;
  weightedPct: number;
}

export interface UnitProgressSummary {
  unit: UnitDefinition;
  rules: GrammarRule[];
  started: number;
  mastered: number;
  needsReview: number;
  weightedPct: number;
  stageCounts: Record<MasteryStage, number>;
  isRecommended: boolean;
}

export interface LanguageProgressStats {
  lang: LangCode;
  totalRules: number;
  overallPct: number;
  stageCounts: Record<MasteryStage, number>;
  levels: LevelProgressSummary[];
  units: UnitProgressSummary[];
  reviewForecast: {
    dueToday: number;
    dueThisWeek: number;
    dueLater: number;
  };
  averageScorePercent: number | null;
  streakDays: number;
  nextRecommendedUnit: UnitDefinition | null;
  nextRecommendedRule: GrammarRule | null;
}

export function computeLanguageProgress(
  state: AppState,
  lang: LangCode,
  now = new Date()
): LanguageProgressStats {
  const rules = getRulesForLang(state, lang);
  const units = getUnitsForLang(state, lang);
  const stageCounts: Record<MasteryStage, number> = {
    new: 0,
    learning: 0,
    consolidating: 0,
    mastered: 0,
  };

  let weightedTotal = 0;
  for (const r of rules) {
    const st = classifyMastery(state.progress[r.id]);
    stageCounts[st] += 1;
    weightedTotal += stageScoreWeight(st);
  }

  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const endOfWeek = new Date(endOfToday.getTime() + 7 * 86400000);

  let dueToday = 0;
  let dueThisWeek = 0;
  let dueLater = 0;

  for (const r of rules) {
    const p = state.progress[r.id];
    if (!p) continue;
    const dueMs = new Date(p.card.due).getTime();
    if (p.errorStreak > 0 || dueMs <= endOfToday.getTime()) {
      dueToday += 1;
    } else if (dueMs <= endOfWeek.getTime()) {
      dueThisWeek += 1;
    } else {
      dueLater += 1;
    }
  }

  const levelsList: CefrLevel[] = lang === 'arz' ? ['A1', 'A2'] : ['A1', 'A2', 'B1', 'B2'];
  const levels: LevelProgressSummary[] = levelsList.map((level) => {
    const lRules = rules.filter((r) => r.level === level);
    let n = 0;
    let l = 0;
    let c = 0;
    let m = 0;
    let w = 0;
    for (const r of lRules) {
      const s = classifyMastery(state.progress[r.id]);
      w += stageScoreWeight(s);
      if (s === 'new') n++;
      else if (s === 'learning') l++;
      else if (s === 'consolidating') c++;
      else m++;
    }
    return {
      level,
      total: lRules.length,
      newCount: n,
      learningCount: l,
      consolidatingCount: c,
      masteredCount: m,
      weightedPct: lRules.length ? Math.round((w / lRules.length) * 100) : 0,
    };
  });

  const langAttempts = state.attempts.filter((a) => a.lang === lang);
  const avgPct = langAttempts.length
    ? Math.round(
        (langAttempts.filter((a) => a.status === 'correct' || a.rating >= 3).length /
          langAttempts.length) *
          100
      )
    : null;

  const dates = new Set(
    state.attempts.map((a) => todayStamp(new Date(a.createdAt)))
  );
  if (state.lastStudyDate) dates.add(state.lastStudyDate);
  const streakDays = computeLocalStreak(dates, now);

  // Recommended rule: prioritize active errors, then unseen at estimated level, then any unseen
  const est = state.profiles[lang].estimatedLevel ?? 'A1';
  const errorRule = rules
    .filter((r) => (state.progress[r.id]?.errorStreak ?? 0) > 0)
    .sort((a, b) => (state.progress[b.id]?.errorStreak ?? 0) - (state.progress[a.id]?.errorStreak ?? 0))[0];
  const dueRule = rules
    .filter((r) => {
      const p = state.progress[r.id];
      return p && new Date(p.card.due).getTime() <= now.getTime();
    })
    .sort(
      (a, b) =>
        new Date(state.progress[a.id]!.card.due).getTime() -
        new Date(state.progress[b.id]!.card.due).getTime()
    )[0];
  const unseenEst = rules.find((r) => !state.progress[r.id] && r.level === est);
  const unseenAny = rules.find((r) => !state.progress[r.id]);
  const nextRecommendedRule = errorRule ?? dueRule ?? unseenEst ?? unseenAny ?? rules[0] ?? null;

  const unitSummaries: UnitProgressSummary[] = units.map((unit) => {
    const uRules = unit.ruleIds
      .map((id) => rules.find((r) => r.id === id))
      .filter((r): r is GrammarRule => Boolean(r));
    const uCounts: Record<MasteryStage, number> = {
      new: 0,
      learning: 0,
      consolidating: 0,
      mastered: 0,
    };
    let w = 0;
    let needsReview = 0;
    for (const r of uRules) {
      const p = state.progress[r.id];
      const st = classifyMastery(p);
      uCounts[st] += 1;
      w += stageScoreWeight(st);
      if (p && (p.errorStreak > 0 || new Date(p.card.due).getTime() <= now.getTime())) {
        needsReview += 1;
      }
    }
    return {
      unit,
      rules: uRules,
      started: uRules.length - uCounts.new,
      mastered: uCounts.mastered,
      needsReview,
      weightedPct: uRules.length ? Math.round((w / uRules.length) * 100) : 0,
      stageCounts: uCounts,
      isRecommended: Boolean(nextRecommendedRule && unit.ruleIds.includes(nextRecommendedRule.id)),
    };
  });

  const nextRecommendedUnit =
    unitSummaries.find((u) => u.isRecommended)?.unit ?? unitSummaries[0]?.unit ?? null;

  return {
    lang,
    totalRules: rules.length,
    overallPct: rules.length ? Math.round((weightedTotal / rules.length) * 100) : 0,
    stageCounts,
    levels,
    units: unitSummaries,
    reviewForecast: { dueToday, dueThisWeek, dueLater },
    averageScorePercent: avgPct,
    streakDays,
    nextRecommendedUnit,
    nextRecommendedRule,
  };
}
