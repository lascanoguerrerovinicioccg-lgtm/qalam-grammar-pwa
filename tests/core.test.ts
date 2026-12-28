import { describe, expect, it } from 'vitest';
import { LANGUAGE_PACKS } from '../src/languages';
import { stripArabicDiacritics } from '../src/languages/arz';
import { buildTokenDiff, levenshteinRatio } from '../src/core/diff';
import {
  applyFsrsReview,
  buildSessionQueue,
  estimateCefrLevel,
  getWeakSpots,
  previewIntervals,
} from '../src/core/fsrsEngine';
import { createInitialState } from '../src/core/storage';
import { EN_EXERCISES } from '../src/data/seedsEn';
import { PT_EXERCISES } from '../src/data/seedsPtBR';
import { ARZ_EXERCISES } from '../src/data/seedsArz';

describe('English LanguagePack', () => {
  const pack = LANGUAGE_PACKS.en;
  it('accepts equivalent contractions', () => {
    const ex = EN_EXERCISES.find((e) => e.id === 'en-p-1b')!;
    expect(pack.checkAnswer("It's raining today", ex).status).toBe('correct');
    expect(pack.checkAnswer('It is raining today.', ex).status).toBe('correct');
  });
  it('detects missing subject error', () => {
    const ex = EN_EXERCISES.find((e) => e.id === 'en-p-1b')!;
    const res = pack.checkAnswer('Is raining today', ex);
    expect(res.status).not.toBe('incorrect'); // very close ratio -> partial warning
    expect(res.diffTokens.some((t) => t.type === 'add' && t.text === 'it')).toBe(true);
  });
  it('marks wrong error_detective distractor strictly incorrect', () => {
    const ex = EN_EXERCISES.find((e) => e.id === 'en-d-1')!;
    const res = pack.checkAnswer('Is very important to practice every day.', ex);
    expect(res.status).toBe('incorrect');
    expect(res.score).toBe(0);
    expect(res.suggestedRating).toBe(1);
  });
});

describe('Brazilian Portuguese LanguagePack', () => {
  const pack = LANGUAGE_PACKS['pt-BR'];
  it('rewards exact accented answer as 100% correct', () => {
    const ex = PT_EXERCISES.find((e) => e.id === 'pt-d-2')!;
    expect(pack.checkAnswer('A casa dela é grande', ex).status).toBe('correct');
  });
  it('marks unaccented valid structure as partial diacritic reminder', () => {
    const ex = PT_EXERCISES.find((e) => e.id === 'pt-d-2')!;
    const res = pack.checkAnswer('A casa dela e grande', ex);
    expect(res.status).toBe('partial');
    expect(res.missingDiacriticsOnly).toBe(true);
  });
  it('rejects European Portuguese progressive in diagnostic', () => {
    const ex = PT_EXERCISES.find((e) => e.id === 'pt-d-6')!;
    const res = pack.checkAnswer('Estou a estudar agora.', ex);
    expect(res.status).toBe('incorrect');
    expect(res.score).toBe(0);
    expect(pack.checkAnswer('Estou estudando agora.', ex).status).toBe('correct');
  });
});

describe('Egyptian Arabic (arz) LanguagePack', () => {
  const pack = LANGUAGE_PACKS.arz;
  it('strips harakat diacritics cleanly', () => {
    expect(stripArabicDiacritics('أَنَا كُوَيِّس')).toBe('أنا كويس');
  });
  it('accepts unvocalized Arabic with normalized alif variants', () => {
    const ex = ARZ_EXERCISES.find((e) => e.id === 'arz-d-1')!;
    expect(pack.checkAnswer('انا كويس', ex).status).toBe('correct');
    expect(pack.checkAnswer('أَنَا كُوَيِّس', ex).status).toBe('correct');
  });
  it('marks wrong ARZ error_detective distractor strictly incorrect', () => {
    const ex = ARZ_EXERCISES.find((e) => e.id === 'arz-d-1')!;
    const res = pack.checkAnswer('أَنَا مِش كُوَيِّس', ex);
    expect(res.status).toBe('incorrect');
    expect(res.score).toBe(0);
  });
  it('accepts Latin transliteration fallback in production mode', () => {
    const ex = ARZ_EXERCISES.find((e) => e.id === 'arz-p-2b')!;
    const res = pack.checkAnswer('ana bashtaghal hena', ex);
    expect(res.status).toBe('correct');
    expect(res.isAlternative).toBe(true);
  });
});

describe('Diff & Similarity Helpers', () => {
  it('builds minimal LCS diff tokens', () => {
    const diff = buildTokenDiff(['i', 'work', 'here'], ['i', 'have', 'worked', 'here']);
    expect(diff.some((t) => t.type === 'ok' && t.text === 'i')).toBe(true);
    expect(diff.some((t) => t.type === 'add' && t.text === 'have')).toBe(true);
  });
  it('scores identical strings as 1.0', () => {
    expect(levenshteinRatio('hello', 'hello')).toBe(1);
    expect(levenshteinRatio('', 'abc')).toBe(0);
  });
});

describe('FSRS Engine & Diagnostic Estimator', () => {
  it('schedules failed review sooner than Easy review', () => {
    const again = applyFsrsReview(undefined, 'en-subj-it', 'en', 1, 'en_sujeto_omitido');
    const easy = applyFsrsReview(undefined, 'en-subj-it', 'en', 4);
    expect(new Date(again.card.due).getTime()).toBeLessThan(new Date(easy.card.due).getTime());
    expect(again.errorStreak).toBe(1);
    expect(easy.errorStreak).toBe(0);
  });

  it('produces readable interval previews', () => {
    const p = previewIntervals(undefined);
    expect(p[1]).toBeTruthy();
    expect(p[4]).toBeTruthy();
  });

  it('ranks missed rules in Weak Spots and prioritizes them in session queue', () => {
    const st = createInitialState();
    st.progress['en-cond-2'] = applyFsrsReview(undefined, 'en-cond-2', 'en', 1, 'en_condicional_2');
    const weak = getWeakSpots(st, 'en', 5);
    expect(weak.length).toBe(1);
    expect(weak[0].ruleId).toBe('en-cond-2');
    const queue = buildSessionQueue(st, 'en', 5);
    expect(queue[0].ruleId).toBe('en-cond-2');
  });

  it('estimates CEFR level monotonically', () => {
    expect(
      estimateCefrLevel('en', [
        { level: 'A1', ok: true },
        { level: 'A1', ok: true },
        { level: 'A2', ok: true },
        { level: 'A2', ok: true },
        { level: 'B1', ok: false },
        { level: 'B1', ok: false },
        { level: 'B2', ok: false },
      ])
    ).toBe('A2');
    expect(
      estimateCefrLevel('arz', [
        { level: 'A1', ok: true },
        { level: 'A1', ok: true },
        { level: 'A2', ok: true },
        { level: 'A2', ok: true },
      ])
    ).toBe('A2');
  });
});
