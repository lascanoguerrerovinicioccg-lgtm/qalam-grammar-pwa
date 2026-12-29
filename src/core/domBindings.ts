import type { ExerciseTemplate, LangCode } from '../types';
import { LANGUAGE_PACKS } from '../languages';
import { getDiagnosticExercises, getExercisesForLang, getExercisesForRule, getUnitsForLang } from '../data';
import { applyFsrsReview, buildSessionQueue } from './fsrsEngine';
import { todayStamp } from './storage';
import { listenOnce, speak } from './speech';
import { pushCloudState, signInWithGoogle, signInWithMagicLink, signOutCloud } from './cloudSync';
import { applyTheme, persistContext, showToast, type AppContext, type ViewName } from './appContext';
import { evaluateCurrent, handleRateAndNext, initSession, prepareCurrentItem } from './sessionController';

export { bindDynamicInputs } from './inputBindings';

export function handleDelegatedClick(ctx: AppContext, e: Event): void {
  const target = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
  if (!target) return;
  const action = target.dataset.action;

  switch (action) {
    case 'set-lang':
      ctx.state.activeLang = target.dataset.lang as LangCode;
      ctx.session = null;
      ctx.activeLessonRuleId = null;
      persistContext(ctx);
      ctx.render();
      break;
    case 'goto':
      ctx.view = target.dataset.view as ViewName;
      ctx.peekRuleId = null;
      ctx.render();
      window.scrollTo({ top: 0 });
      break;
    case 'toggle-theme':
      ctx.state.theme = ctx.state.theme === 'dark' ? 'light' : 'dark';
      applyTheme(ctx.state);
      persistContext(ctx);
      ctx.render();
      break;
    case 'open-onboarding':
      ctx.onboardingStep = 0;
      ctx.showOnboarding = true;
      ctx.render();
      break;
    case 'onboard-next':
      ctx.onboardingStep += 1;
      ctx.render();
      break;
    case 'onboard-prev':
      ctx.onboardingStep = Math.max(0, ctx.onboardingStep - 1);
      ctx.render();
      break;
    case 'close-onboarding':
    case 'close-onboarding-backdrop':
      if (action === 'close-onboarding-backdrop' && e.target !== target) return;
      ctx.showOnboarding = false;
      ctx.state.onboardingDone = true;
      persistContext(ctx);
      ctx.render();
      break;
    case 'start-diagnostic':
      initSession(ctx, getDiagnosticExercises(ctx.state, ctx.state.activeLang), 'Evaluación diagnóstica', true);
      break;
    case 'skip-diagnostic':
      ctx.state.profiles[ctx.state.activeLang].diagnosticDone = true;
      persistContext(ctx);
      ctx.render();
      break;
    case 'start-session':
      initSession(ctx, buildSessionQueue(ctx.state, ctx.state.activeLang, 8), `Sesión ${LANGUAGE_PACKS[ctx.state.activeLang].name}`);
      break;
    case 'open-lesson':
      ctx.activeLessonRuleId = target.dataset.rule!;
      ctx.peekRuleId = null;
      ctx.view = 'lesson';
      ctx.render();
      window.scrollTo({ top: 0 });
      break;
    case 'open-peek':
      ctx.peekRuleId = target.dataset.rule!;
      ctx.render();
      break;
    case 'close-peek':
    case 'close-peek-backdrop':
      if (action === 'close-peek-backdrop' && e.target !== target) return;
      ctx.peekRuleId = null;
      ctx.render();
      break;
    case 'mark-known': {
      const ruleId = target.dataset.rule!;
      let p = applyFsrsReview(ctx.state.progress[ruleId], ruleId, ctx.state.activeLang, 4);
      p = applyFsrsReview(p, ruleId, ctx.state.activeLang, 4);
      p.card.stability = Math.max(14, p.card.stability);
      p.card.state = 2;
      p.errorStreak = 0;
      ctx.state.progress[ruleId] = p;
      persistContext(ctx);
      showToast('Marcada como Dominada');
      ctx.view = 'path';
      ctx.render();
      break;
    }
    case 'practice-rule':
      initSession(ctx, getExercisesForRule(ctx.state, target.dataset.rule!), 'Práctica dirigida');
      break;
    case 'practice-unit': {
      const unit = getUnitsForLang(ctx.state, ctx.state.activeLang).find((u) => u.id === target.dataset.unit);
      if (!unit) return;
      const pool = getExercisesForLang(ctx.state, ctx.state.activeLang).filter((ex) => unit.ruleIds.includes(ex.ruleId));
      const firstPass = unit.ruleIds
        .map((rid) => pool.find((ex) => ex.ruleId === rid))
        .filter((x): x is ExerciseTemplate => Boolean(x));
      const extras = pool.filter((ex) => !firstPass.some((fp) => fp.id === ex.id)).slice(0, 5);
      initSession(ctx, [...firstPass, ...extras], unit.titleEs);
      break;
    }
    case 'exit-session':
      ctx.session?.stopListen?.();
      ctx.session = null;
      ctx.view = 'today';
      ctx.render();
      break;
    case 'toggle-harakat':
      ctx.state.profiles[ctx.state.activeLang].scriptPrefs.showHarakat = !ctx.state.profiles[ctx.state.activeLang].scriptPrefs.showHarakat;
      persistContext(ctx);
      ctx.render();
      break;
    case 'toggle-translit':
      ctx.state.profiles[ctx.state.activeLang].scriptPrefs.showTransliteration = !ctx.state.profiles[ctx.state.activeLang].scriptPrefs.showTransliteration;
      persistContext(ctx);
      ctx.render();
      break;
    case 'toggle-hint':
      if (ctx.session) { ctx.session.showHint = !ctx.session.showHint; ctx.render(); }
      break;
    case 'speak-source':
      if (ctx.session) {
        const ex = ctx.session.queue[ctx.session.index];
        speak(ex.targetArabic?.plain ?? ex.targetAnswer, ex.lang, ctx.state.profiles[ex.lang].scriptPrefs.speechRate);
      }
      break;
    case 'speak-text':
      speak(target.dataset.text ?? '', ctx.state.activeLang, ctx.state.profiles[ctx.state.activeLang].scriptPrefs.speechRate);
      break;
    case 'select-option':
      if (ctx.session && !ctx.session.evalResult) { ctx.session.selectedOption = target.dataset.option ?? ''; ctx.render(); }
      break;
    case 'pick-chip':
      if (ctx.session && !ctx.session.evalResult) {
        const idx = Number(target.dataset.idx);
        if (!ctx.session.selectedChips.includes(idx)) { ctx.session.selectedChips.push(idx); ctx.render(); }
      }
      break;
    case 'remove-chip':
      if (ctx.session && !ctx.session.evalResult) { ctx.session.selectedChips.splice(Number(target.dataset.pos), 1); ctx.render(); }
      break;
    case 'insert-key':
      if (ctx.session && !ctx.session.evalResult) {
        ctx.session.textInput += target.dataset.key ?? '';
        ctx.render();
        const inp = document.getElementById('answer-input') as HTMLTextAreaElement | null;
        if (inp) { inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; }
      }
      break;
    case 'voice-input':
      if (ctx.session && !ctx.session.evalResult) {
        if (ctx.session.isListening) { ctx.session.stopListen?.(); ctx.session.isListening = false; ctx.render(); return; }
        ctx.session.isListening = true;
        ctx.session.stopListen = listenOnce(
          ctx.state.activeLang,
          (t) => { if (ctx.session) ctx.session.textInput = t; },
          () => { if (ctx.session) { ctx.session.isListening = false; ctx.session.stopListen = null; ctx.render(); } }
        );
        ctx.render();
      }
      break;
    case 'check-answer':
      evaluateCurrent(ctx);
      break;
    case 'rate-and-next':
      handleRateAndNext(ctx, Number(target.dataset.rating) as 1 | 2 | 3 | 4);
      break;
    case 'retry-new-sentence':
      if (ctx.session) {
        const currentId = ctx.session.queue[ctx.session.index].id;
        const alt = getExercisesForRule(ctx.state, target.dataset.rule!).find((x) => x.id !== currentId);
        if (alt) { ctx.session.queue.splice(ctx.session.index + 1, 0, alt); ctx.session.index += 1; prepareCurrentItem(ctx.session); ctx.render(); }
      }
      break;
    case 'open-custom-modal':
      ctx.showCustomModal = true;
      ctx.render();
      break;
    case 'close-modal':
    case 'close-modal-backdrop':
      if (action === 'close-modal-backdrop' && e.target !== target) return;
      ctx.showCustomModal = false;
      ctx.render();
      break;
    case 'export-json': {
      const blob = new Blob([JSON.stringify(ctx.state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `qalam-backup-${todayStamp()}.json`; a.click();
      URL.revokeObjectURL(url);
      showToast('Respaldo JSON descargado');
      break;
    }
    case 'cloud-google':
      void signInWithGoogle().then((r) => { if (!r.ok) showToast(r.message); });
      break;
    case 'cloud-magic-link': {
      const email = (document.getElementById('cloud-email') as HTMLInputElement | null)?.value.trim() ?? '';
      if (!email) { showToast('Escribe tu correo primero'); return; }
      void signInWithMagicLink(email).then((r) => showToast(r.message));
      break;
    }
    case 'cloud-sync-now':
      if (!ctx.cloudUser) return;
      ctx.syncBusy = true; ctx.render();
      void pushCloudState(ctx.cloudUser.id, ctx.state).then((ok) => {
        ctx.syncBusy = false;
        showToast(ok ? 'Sincronizado con Supabase' : 'Error al sincronizar');
        ctx.render();
      });
      break;
    case 'cloud-logout':
      void signOutCloud().then(() => { ctx.cloudUser = null; showToast('Sesión cerrada'); ctx.render(); });
      break;
  }
}
