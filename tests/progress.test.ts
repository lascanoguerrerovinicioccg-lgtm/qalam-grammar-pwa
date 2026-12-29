import { describe, expect, it } from 'vitest';
import {
  classifyMastery,
  computeLanguageProgress,
  computeLocalStreak,
} from '../src/core/progress';
import { applyFsrsReview } from '../src/core/fsrsEngine';
import { createInitialState, mergeDefaults, todayStamp } from '../src/core/storage';
import { LANGUAGE_PACKS } from '../src/languages';
import { EN_EXERCISES } from '../src/data/seedsEn';
import { ARZ_EXERCISES } from '../src/data/seedsArz';
import { PT_EXERCISES } from '../src/data/seedsPtBR';

describe('Progress v2 (4-stage mastery & forecast)', () => {
  it('classifies new -> learning -> consolidating -> mastered accurately', () => {
    expect(classifyMastery(undefined)).toBe('new');
    let p = applyFsrsReview(undefined, 'en-subj-it', 'en', 1, 'en_sujeto_omitido');
    expect(classifyMastery(p)).toBe('learning');

    p = applyFsrsReview(p, 'en-subj-it', 'en', 3);
    expect(classifyMastery(p)).toBe('learning'); // only 1 correctCount

    p = applyFsrsReview(p, 'en-subj-it', 'en', 3);
    expect(['consolidating', 'mastered']).toContain(classifyMastery(p));

    p.card.stability = 10;
    p.card.state = 2;
    p.errorStreak = 0;
    expect(classifyMastery(p)).toBe('mastered');
  });

  it('computes local streak across consecutive days without zeroing before end of day', () => {
    const now = new Date(2026, 11, 29, 9, 0, 0);
    const y = new Date(2026, 11, 28, 22, 0, 0);
    const d2 = new Date(2026, 11, 27, 10, 0, 0);
    const set = new Set([todayStamp(y), todayStamp(d2)]);
    expect(computeLocalStreak(set, now)).toBe(2);
    set.add(todayStamp(now));
    expect(computeLocalStreak(set, now)).toBe(3);
  });

  it('builds unit stats, CEFR bars, and SRS review forecast cleanly', () => {
    const st = createInitialState();
    st.progress['en-subj-it'] = applyFsrsReview(undefined, 'en-subj-it', 'en', 1, 'en_sujeto_omitido');
    const easy = applyFsrsReview(undefined, 'en-be-age-feel', 'en', 4);
    easy.card.due = new Date(Date.now() + 3 * 86400000).toISOString();
    st.progress['en-be-age-feel'] = easy;
    const stats = computeLanguageProgress(st, 'en');
    expect(stats.totalRules).toBe(12);
    expect(stats.units.length).toBe(4);
    expect(stats.reviewForecast.dueToday).toBeGreaterThanOrEqual(1);
    expect(stats.reviewForecast.dueThisWeek).toBeGreaterThanOrEqual(1);
    expect(stats.overallPct).toBeGreaterThan(0);
    expect(stats.nextRecommendedRule?.id).toBe('en-subj-it');
  });

  it('migrates v1 state safely without losing progress', () => {
    const legacy = {
      activeLang: 'pt-BR' as const,
      progress: {
        'pt-contr-em': applyFsrsReview(undefined, 'pt-contr-em', 'pt-BR', 3),
      },
    };
    const migrated = mergeDefaults(legacy);
    expect(migrated.onboardingDone).toBe(false);
    expect(migrated.progress['pt-contr-em']).toBeDefined();
    expect(migrated.profiles.arz.scriptPrefs.showHarakat).toBe(true);
  });
});

describe('cloze_dialogue strict grading across languages', () => {
  it('grades EN cloze_dialogue strictly', () => {
    const ex = EN_EXERCISES.find((e) => e.mode === 'cloze_dialogue')!;
    expect(LANGUAGE_PACKS.en.checkAnswer(ex.targetAnswer, ex).status).toBe('correct');
    const wrong = ex.wrongOptions!.find((o) => o !== ex.targetAnswer)!;
    const res = LANGUAGE_PACKS.en.checkAnswer(wrong, ex);
    expect(res.status).toBe('incorrect');
    expect(res.score).toBe(0);
  });

  it('grades PT-BR cloze_dialogue strictly', () => {
    const ex = PT_EXERCISES.find((e) => e.mode === 'cloze_dialogue')!;
    expect(LANGUAGE_PACKS['pt-BR'].checkAnswer(ex.targetAnswer, ex).status).toBe('correct');
    const wrong = ex.wrongOptions!.find((o) => o !== ex.targetAnswer)!;
    expect(LANGUAGE_PACKS['pt-BR'].checkAnswer(wrong, ex).status).toBe('incorrect');
  });

  it('grades ARZ cloze_dialogue strictly', () => {
    const ex = ARZ_EXERCISES.find((e) => e.mode === 'cloze_dialogue')!;
    expect(LANGUAGE_PACKS.arz.checkAnswer(ex.targetAnswer, ex).status).toBe('correct');
    const wrong = ex.wrongOptions!.find((o) => o !== ex.targetAnswer)!;
    expect(LANGUAGE_PACKS.arz.checkAnswer(wrong, ex).status).toBe('incorrect');
  });
});
