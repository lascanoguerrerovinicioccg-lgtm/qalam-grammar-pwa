import type { AppState, CefrLevel, ExerciseTemplate, GrammarRule } from '../types';
import { newRuleProgress } from './fsrsEngine';
import { mergeDefaults } from './storage';
import { applyTheme, persistContext, showToast, type AppContext } from './appContext';
import { evaluateCurrent } from './sessionController';

export function bindDynamicInputs(ctx: AppContext): void {
  const answerInput = document.getElementById('answer-input') as HTMLTextAreaElement | null;
  if (answerInput && ctx.session) {
    answerInput.addEventListener('input', () => {
      if (!ctx.session) return;
      ctx.session.textInput = answerInput.value;
      const btn = document.getElementById('btn-check-answer') as HTMLButtonElement | null;
      if (btn) btn.disabled = !ctx.session.textInput.trim();
    });
    answerInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !ctx.session?.evalResult && answerInput.value.trim()) {
        e.preventDefault();
        evaluateCurrent(ctx);
      }
    });
  }

  const rateSel = document.getElementById('speech-rate-select') as HTMLSelectElement | null;
  if (rateSel) {
    rateSel.addEventListener('change', () => {
      ctx.state.profiles[ctx.state.activeLang].scriptPrefs.speechRate = Number(rateSel.value);
      persistContext(ctx);
      showToast(`Velocidad de audio: ${rateSel.value}×`);
    });
  }

  const importFile = document.getElementById('import-file') as HTMLInputElement | null;
  if (importFile) {
    importFile.addEventListener('change', async () => {
      const f = importFile.files?.[0];
      if (!f) return;
      try {
        ctx.state = mergeDefaults(JSON.parse(await f.text()) as Partial<AppState>);
        applyTheme(ctx.state);
        persistContext(ctx);
        showToast('Progreso importado correctamente');
        ctx.render();
      } catch {
        showToast('Archivo JSON inválido');
      }
    });
  }

  const form = document.getElementById('custom-rule-form') as HTMLFormElement | null;
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = (document.getElementById('cr-title') as HTMLInputElement).value.trim();
      const level = (document.getElementById('cr-level') as HTMLSelectElement).value as CefrLevel;
      const prompt = (document.getElementById('cr-prompt') as HTMLInputElement).value.trim();
      const target = (document.getElementById('cr-target') as HTMLInputElement).value.trim();
      const note = (document.getElementById('cr-note') as HTMLTextAreaElement).value.trim();
      if (!title || !prompt || !target || !note) return;
      const id = `custom-${Date.now()}`;
      const lang = ctx.state.activeLang;
      const rule: GrammarRule = {
        id, lang, level, titleEs: title, pattern: 'Regla personalizada',
        formulaParts: [title], ruleMiniEs: note, contrastEs: note,
        errorTag: `custom_${lang}`, exampleTarget: target, exampleEs: prompt, isCustom: true,
      };
      const ex: ExerciseTemplate = {
        id: `${id}-ex`, ruleId: id, lang, level, mode: 'production',
        promptEs: `Traduce o produce: «${prompt}»`, targetAnswer: target,
        explanationEs: note, errorTag: `custom_${lang}`,
      };
      ctx.state.customRules.unshift(rule);
      ctx.state.customExercises.unshift(ex);
      ctx.state.progress[id] = newRuleProgress(id, lang);
      persistContext(ctx);
      ctx.showCustomModal = false;
      showToast('Regla guardada en tu Ruta');
      ctx.render();
    });
  }
}
