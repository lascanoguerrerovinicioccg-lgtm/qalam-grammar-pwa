import type { CefrLevel, ExerciseTemplate } from '../types';
import type { SessionState } from '../views/sessionView';
import { LANGUAGE_PACKS } from '../languages';
import { getRulesForLang } from '../data';
import { applyFsrsReview, estimateCefrLevel } from './fsrsEngine';
import { classifyMastery, computeLanguageProgress } from './progress';
import { requestSemanticEval, shouldInvokeLevel2 } from './aiEvaluator';
import { persistContext, recordDailyActivity, shuffle, type AppContext } from './appContext';

export function initSession(
  ctx: AppContext,
  queue: ExerciseTemplate[],
  label: string,
  isDiagnostic = false
): void {
  const first = queue[0];
  ctx.session = {
    isDiagnostic,
    label,
    queue,
    index: 0,
    selectedOption: '',
    selectedChips: [],
    shuffledBlocks: first?.blocks ? shuffle(first.blocks) : [],
    textInput: '',
    showHint: false,
    evalResult: null,
    diagnosticOutcomes: [],
    stageChanges: [],
    sessionCorrect: 0,
    finishedSummary: null,
    isListening: false,
    stopListen: null,
  };
  ctx.view = 'session';
  ctx.render();
  window.scrollTo({ top: 0 });
}

export function prepareCurrentItem(session: SessionState | null): void {
  if (!session) return;
  const ex = session.queue[session.index];
  session.selectedOption = '';
  session.selectedChips = [];
  session.shuffledBlocks = ex?.blocks ? shuffle(ex.blocks) : [];
  session.textInput = '';
  session.showHint = false;
  session.evalResult = null;
}

export function getCurrentUserAnswer(ex: ExerciseTemplate, s: SessionState): string {
  const isMcq =
    ex.mode === 'error_detective' || (ex.mode === 'cloze_dialogue' && Boolean(ex.wrongOptions?.length));
  if (isMcq) return s.selectedOption;
  if (ex.mode === 'blocks') return s.selectedChips.map((i) => s.shuffledBlocks[i]).join(' ');
  return s.textInput;
}

export function evaluateCurrent(ctx: AppContext): void {
  if (!ctx.session) return;
  const session = ctx.session;
  const idx = session.index;
  const ex = session.queue[idx];
  const answer = getCurrentUserAnswer(ex, session);
  if (!answer.trim()) return;
  const local = LANGUAGE_PACKS[ex.lang].checkAnswer(answer, ex);
  session.evalResult = local;
  if (local.status === 'correct') session.sessionCorrect += 1;
  const diagIdx = session.isDiagnostic ? session.diagnosticOutcomes.length : -1;
  if (session.isDiagnostic) {
    session.diagnosticOutcomes.push({
      ruleId: ex.ruleId,
      level: ex.level,
      ok: local.status === 'correct',
      errorTag: local.errorTag,
    });
  }
  ctx.render();

  if (shouldInvokeLevel2(ex, local)) {
    void requestSemanticEval(ex, answer, local).then((aiRes) => {
      if (!aiRes) return;
      if (ctx.session !== session || session.index !== idx || session.finishedSummary) return;
      if (local.status !== 'correct' && aiRes.status === 'correct') session.sessionCorrect += 1;
      else if (local.status === 'correct' && aiRes.status !== 'correct') session.sessionCorrect -= 1;
      if (diagIdx >= 0 && session.diagnosticOutcomes[diagIdx]) {
        session.diagnosticOutcomes[diagIdx].ok = aiRes.status === 'correct';
        session.diagnosticOutcomes[diagIdx].errorTag = aiRes.errorTag;
      }
      session.evalResult = aiRes;
      ctx.render();
    });
  }
}

export function handleRateAndNext(ctx: AppContext, rating: 1 | 2 | 3 | 4): void {
  if (!ctx.session) return;
  const ex = ctx.session.queue[ctx.session.index];
  const userAnswer = getCurrentUserAnswer(ex, ctx.session);
  const res = ctx.session.evalResult;
  const prevStage = classifyMastery(ctx.state.progress[ex.ruleId]);

  ctx.state.progress[ex.ruleId] = applyFsrsReview(
    ctx.state.progress[ex.ruleId],
    ex.ruleId,
    ex.lang,
    rating,
    res?.errorTag
  );
  const nextStage = classifyMastery(ctx.state.progress[ex.ruleId]);
  if (nextStage !== prevStage) {
    const ruleTitle =
      getRulesForLang(ctx.state, ex.lang).find((r) => r.id === ex.ruleId)?.titleEs ?? ex.ruleId;
    const idx = ctx.session.stageChanges.findIndex((c) => c.ruleId === ex.ruleId);
    if (idx >= 0) ctx.session.stageChanges[idx].to = nextStage;
    else ctx.session.stageChanges.push({ ruleId: ex.ruleId, titleEs: ruleTitle, from: prevStage, to: nextStage });
  }

  ctx.state.attempts.push({
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ruleId: ex.ruleId,
    exerciseId: ex.id,
    lang: ex.lang,
    mode: ex.mode,
    userAnswer,
    status: res?.status ?? 'incorrect',
    errorTag: res?.errorTag,
    rating,
    createdAt: new Date().toISOString(),
  });
  recordDailyActivity(ctx.state);

  if (ctx.session.index + 1 >= ctx.session.queue.length) {
    let est: CefrLevel | undefined;
    if (ctx.session.isDiagnostic) {
      est = estimateCefrLevel(ex.lang, ctx.session.diagnosticOutcomes);
      ctx.state.profiles[ex.lang].estimatedLevel = est;
      ctx.state.profiles[ex.lang].diagnosticDone = true;
    }
    const nextStats = computeLanguageProgress(ctx.state, ex.lang);
    ctx.session.finishedSummary = {
      total: ctx.session.queue.length,
      correct: ctx.session.isDiagnostic
        ? ctx.session.diagnosticOutcomes.filter((o) => o.ok).length
        : ctx.session.sessionCorrect,
      estimatedLevel: est,
      nextRuleId: nextStats.nextRecommendedRule?.id,
      nextRuleTitle: nextStats.nextRecommendedRule?.titleEs,
    };
    persistContext(ctx);
    ctx.render();
    window.scrollTo({ top: 0 });
    return;
  }

  ctx.session.index += 1;
  prepareCurrentItem(ctx.session);
  persistContext(ctx);
  ctx.render();
  window.scrollTo({ top: 0 });
}
