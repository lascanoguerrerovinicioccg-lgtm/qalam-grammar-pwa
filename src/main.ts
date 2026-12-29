import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/noto-sans-arabic/400.css';
import '@fontsource/noto-sans-arabic/500.css';
import '@fontsource/noto-sans-arabic/600.css';
import '@fontsource/noto-sans-arabic/700.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/rtl.css';
import './styles/v2.css';

import type { User } from '@supabase/supabase-js';
import type {
  AppState,
  CefrLevel,
  ExerciseTemplate,
  GrammarRule,
  LangCode,
} from './types';
import { LANGUAGE_PACKS } from './languages';
import {
  getDiagnosticExercises,
  getExercisesForLang,
  getExercisesForRule,
  getRulesForLang,
  getUnitsForLang,
} from './data';
import {
  applyFsrsReview,
  buildSessionQueue,
  estimateCefrLevel,
  newRuleProgress,
} from './core/fsrsEngine';
import { classifyMastery, computeLanguageProgress } from './core/progress';
import { createInitialState, loadState, mergeDefaults, saveState, todayStamp } from './core/storage';
import { listenOnce, speak } from './core/speech';
import { icons } from './core/icons';
import {
  getSignedInUser,
  isCloudConfigured,
  pullCloudState,
  pushCloudState,
  signInWithGoogle,
  signInWithMagicLink,
  signOutCloud,
} from './core/cloudSync';
import { renderTodayView } from './views/todayView';
import { renderPathView } from './views/pathView';
import { renderLessonView, renderRulePeekSheet } from './views/lessonView';
import { renderProgressView } from './views/progressView';
import { renderCustomModal, renderSettingsView } from './views/settingsView';
import { renderOnboardingModal } from './views/onboardingModal';
import { renderSessionView, type SessionState } from './views/sessionView';

type ViewName = 'today' | 'path' | 'progress' | 'settings' | 'lesson' | 'session';

let state: AppState = createInitialState();
let view: ViewName = 'today';
let activeLessonRuleId: string | null = null;
let peekRuleId: string | null = null;
let session: SessionState | null = null;
let showCustomModal = false;
let showOnboarding = false;
let onboardingStep = 0;
let toastTimer: number | null = null;
let cloudUser: User | null = null;
let syncBusy = false;

const root = document.getElementById('app')!;

function showToast(msg: string): void {
  document.querySelector('.toast')?.remove();
  if (toastTimer) window.clearTimeout(toastTimer);
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  toastTimer = window.setTimeout(() => el.remove(), 2600);
}

function applyTheme(): void {
  document.documentElement.setAttribute('data-theme', state.theme);
}

function persist(): void {
  void saveState(state);
  if (cloudUser) void pushCloudState(cloudUser.id, state);
}

function recordDailyActivity(): void {
  const today = todayStamp();
  if (state.lastStudyDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    state.streakDays = state.lastStudyDate === todayStamp(yesterday) ? state.streakDays + 1 : 1;
    state.lastStudyDate = today;
    state.todayCount = 0;
  }
  state.todayCount += 1;
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function initSession(queue: ExerciseTemplate[], label: string, isDiagnostic = false): void {
  const first = queue[0];
  session = {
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
  view = 'session';
  render();
  window.scrollTo({ top: 0 });
}

function prepareCurrentItem(): void {
  if (!session) return;
  const ex = session.queue[session.index];
  session.selectedOption = '';
  session.selectedChips = [];
  session.shuffledBlocks = ex?.blocks ? shuffle(ex.blocks) : [];
  session.textInput = '';
  session.showHint = false;
  session.evalResult = null;
}

function navIcon(name: 'today' | 'path' | 'progress' | 'settings'): string {
  if (name === 'today') return icons.sparkle(19);
  if (name === 'path') return icons.map(19);
  if (name === 'progress') return icons.barChart(19);
  return icons.settings(19);
}

function render(): void {
  const navItems: Array<{ id: 'today' | 'path' | 'progress' | 'settings'; label: string }> = [
    { id: 'today', label: 'Hoy' },
    { id: 'path', label: 'Ruta' },
    { id: 'progress', label: 'Progreso' },
    { id: 'settings', label: 'Ajustes' },
  ];

  const activeNav = view === 'lesson' ? 'path' : view === 'session' ? 'today' : view;
  const lessonRule = activeLessonRuleId
    ? getRulesForLang(state, state.activeLang).find((r) => r.id === activeLessonRuleId) ?? null
    : null;
  const peekRule = peekRuleId
    ? getRulesForLang(state, state.activeLang).find((r) => r.id === peekRuleId) ?? null
    : null;

  let mainHtml = '';
  if (view === 'today') mainHtml = renderTodayView(state);
  else if (view === 'path') mainHtml = renderPathView(state);
  else if (view === 'progress') mainHtml = renderProgressView(state);
  else if (view === 'settings') mainHtml = renderSettingsView(state, cloudUser, syncBusy);
  else if (view === 'lesson' && lessonRule) {
    mainHtml = renderLessonView(state, lessonRule, getExercisesForRule(state, lessonRule.id).length);
  } else if (view === 'session' && session) {
    mainHtml = renderSessionView(state, session);
  } else {
    mainHtml = renderTodayView(state);
  }

  root.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand">
            <img src="/icon.svg" alt="" class="brand-mark" />
            <span>Qalam</span>
          </div>
          <nav class="desktop-nav" aria-label="Navegación principal">
            ${navItems
              .map(
                (n) => `<button class="nav-link ${activeNav === n.id ? 'active' : ''}" data-action="goto" data-view="${n.id}">${n.label}</button>`
              )
              .join('')}
          </nav>
          <div class="topbar-actions">
            <button class="sync-pill ${cloudUser ? 'online' : ''}" data-action="goto" data-view="settings" title="${cloudUser ? 'Sincronizado en la nube' : isCloudConfigured() ? 'Supabase listo — inicia sesión' : 'Guardado local'}">
              ${cloudUser || isCloudConfigured() ? icons.cloud(14) : icons.cloudOff(14)}
              <span>${cloudUser ? 'Nube' : isCloudConfigured() ? 'Sin sesión' : 'Local'}</span>
            </button>
            <button class="icon-btn" data-action="open-onboarding" aria-label="Guía rápida de uso">${icons.help(18)}</button>
            <button class="icon-btn" id="btn-theme" data-action="toggle-theme" aria-label="Cambiar tema">
              ${state.theme === 'dark' ? icons.sun(18) : icons.moon(18)}
            </button>
          </div>
        </div>
      </header>

      <main class="main-content">${mainHtml}</main>

      <nav class="bottom-nav" aria-label="Navegación móvil">
        ${navItems
          .map(
            (n) => `
            <button class="bottom-tab ${activeNav === n.id ? 'active' : ''}" data-action="goto" data-view="${n.id}">
              ${navIcon(n.id)}
              <span>${n.label}</span>
            </button>
          `
          )
          .join('')}
      </nav>
      ${showCustomModal ? renderCustomModal(state) : ''}
      ${peekRule ? renderRulePeekSheet(state, peekRule) : ''}
      ${showOnboarding ? renderOnboardingModal(onboardingStep) : ''}
    </div>
  `;

  bindDynamicInputs();
}

function getCurrentUserAnswer(ex: ExerciseTemplate, s: SessionState): string {
  const isMcq = ex.mode === 'error_detective' || (ex.mode === 'cloze_dialogue' && Boolean(ex.wrongOptions?.length));
  if (isMcq) return s.selectedOption;
  if (ex.mode === 'blocks') return s.selectedChips.map((i) => s.shuffledBlocks[i]).join(' ');
  return s.textInput;
}

function evaluateCurrent(): void {
  if (!session) return;
  const ex = session.queue[session.index];
  const answer = getCurrentUserAnswer(ex, session);
  if (!answer.trim()) return;
  session.evalResult = LANGUAGE_PACKS[ex.lang].checkAnswer(answer, ex);
  if (session.evalResult.status === 'correct') session.sessionCorrect += 1;
  if (session.isDiagnostic) {
    session.diagnosticOutcomes.push({
      ruleId: ex.ruleId,
      level: ex.level,
      ok: session.evalResult.status === 'correct',
      errorTag: session.evalResult.errorTag,
    });
  }
  render();
}

function handleRateAndNext(rating: 1 | 2 | 3 | 4): void {
  if (!session) return;
  const ex = session.queue[session.index];
  const userAnswer = getCurrentUserAnswer(ex, session);
  const res = session.evalResult;
  const prevStage = classifyMastery(state.progress[ex.ruleId]);

  state.progress[ex.ruleId] = applyFsrsReview(
    state.progress[ex.ruleId],
    ex.ruleId,
    ex.lang,
    rating,
    res?.errorTag
  );
  const nextStage = classifyMastery(state.progress[ex.ruleId]);
  if (nextStage !== prevStage) {
    const ruleTitle =
      getRulesForLang(state, ex.lang).find((r) => r.id === ex.ruleId)?.titleEs ?? ex.ruleId;
    const idx = session.stageChanges.findIndex((c) => c.ruleId === ex.ruleId);
    if (idx >= 0) session.stageChanges[idx].to = nextStage;
    else session.stageChanges.push({ ruleId: ex.ruleId, titleEs: ruleTitle, from: prevStage, to: nextStage });
  }

  state.attempts.push({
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
  recordDailyActivity();

  if (session.index + 1 >= session.queue.length) {
    let est: CefrLevel | undefined;
    if (session.isDiagnostic) {
      est = estimateCefrLevel(ex.lang, session.diagnosticOutcomes);
      state.profiles[ex.lang].estimatedLevel = est;
      state.profiles[ex.lang].diagnosticDone = true;
    }
    const nextStats = computeLanguageProgress(state, ex.lang);
    session.finishedSummary = {
      total: session.queue.length,
      correct: session.isDiagnostic
        ? session.diagnosticOutcomes.filter((o) => o.ok).length
        : session.sessionCorrect,
      estimatedLevel: est,
      nextRuleId: nextStats.nextRecommendedRule?.id,
      nextRuleTitle: nextStats.nextRecommendedRule?.titleEs,
    };
    persist();
    render();
    window.scrollTo({ top: 0 });
    return;
  }

  session.index += 1;
  prepareCurrentItem();
  persist();
  render();
  window.scrollTo({ top: 0 });
}

function bindDynamicInputs(): void {
  const answerInput = document.getElementById('answer-input') as HTMLTextAreaElement | null;
  if (answerInput && session) {
    answerInput.addEventListener('input', () => {
      if (!session) return;
      session.textInput = answerInput.value;
      const btn = document.getElementById('btn-check-answer') as HTMLButtonElement | null;
      if (btn) btn.disabled = !session.textInput.trim();
    });
    answerInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !session?.evalResult && answerInput.value.trim()) {
        e.preventDefault();
        evaluateCurrent();
      }
    });
  }

  const rateSel = document.getElementById('speech-rate-select') as HTMLSelectElement | null;
  if (rateSel) {
    rateSel.addEventListener('change', () => {
      state.profiles[state.activeLang].scriptPrefs.speechRate = Number(rateSel.value);
      persist();
      showToast(`Velocidad de audio: ${rateSel.value}×`);
    });
  }

  const importFile = document.getElementById('import-file') as HTMLInputElement | null;
  if (importFile) {
    importFile.addEventListener('change', async () => {
      const f = importFile.files?.[0];
      if (!f) return;
      try {
        state = mergeDefaults(JSON.parse(await f.text()) as Partial<AppState>);
        applyTheme();
        persist();
        showToast('Progreso importado correctamente');
        render();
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
      const lang = state.activeLang;
      const rule: GrammarRule = {
        id,
        lang,
        level,
        titleEs: title,
        pattern: 'Regla personalizada',
        formulaParts: [title],
        ruleMiniEs: note,
        contrastEs: note,
        errorTag: `custom_${lang}`,
        exampleTarget: target,
        exampleEs: prompt,
        isCustom: true,
      };
      const ex: ExerciseTemplate = {
        id: `${id}-ex`,
        ruleId: id,
        lang,
        level,
        mode: 'production',
        promptEs: `Traduce o produce: «${prompt}»`,
        targetAnswer: target,
        explanationEs: note,
        errorTag: `custom_${lang}`,
      };
      state.customRules.unshift(rule);
      state.customExercises.unshift(ex);
      state.progress[id] = newRuleProgress(id, lang);
      persist();
      showCustomModal = false;
      showToast('Regla guardada en tu Ruta');
      render();
    });
  }
}

root.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
  if (!target) return;
  const action = target.dataset.action;

  if (action === 'set-lang') {
    state.activeLang = target.dataset.lang as LangCode;
    session = null;
    activeLessonRuleId = null;
    persist();
    render();
  } else if (action === 'goto') {
    view = target.dataset.view as ViewName;
    peekRuleId = null;
    render();
    window.scrollTo({ top: 0 });
  } else if (action === 'toggle-theme') {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    persist();
    render();
  } else if (action === 'open-onboarding') {
    onboardingStep = 0;
    showOnboarding = true;
    render();
  } else if (action === 'onboard-next') {
    onboardingStep += 1;
    render();
  } else if (action === 'onboard-prev') {
    onboardingStep = Math.max(0, onboardingStep - 1);
    render();
  } else if (action === 'close-onboarding' || (action === 'close-onboarding-backdrop' && e.target === target)) {
    showOnboarding = false;
    state.onboardingDone = true;
    persist();
    render();
  } else if (action === 'start-diagnostic') {
    initSession(getDiagnosticExercises(state, state.activeLang), 'Evaluación diagnóstica', true);
  } else if (action === 'skip-diagnostic') {
    state.profiles[state.activeLang].diagnosticDone = true;
    persist();
    render();
  } else if (action === 'start-session') {
    initSession(buildSessionQueue(state, state.activeLang, 8), `Sesión ${LANGUAGE_PACKS[state.activeLang].name}`);
  } else if (action === 'open-lesson') {
    activeLessonRuleId = target.dataset.rule!;
    peekRuleId = null;
    view = 'lesson';
    render();
    window.scrollTo({ top: 0 });
  } else if (action === 'open-peek') {
    peekRuleId = target.dataset.rule!;
    render();
  } else if (action === 'close-peek' || (action === 'close-peek-backdrop' && e.target === target)) {
    peekRuleId = null;
    render();
  } else if (action === 'mark-known') {
    const ruleId = target.dataset.rule!;
    let p = applyFsrsReview(state.progress[ruleId], ruleId, state.activeLang, 4);
    p = applyFsrsReview(p, ruleId, state.activeLang, 4);
    p.card.stability = Math.max(14, p.card.stability);
    p.card.state = 2;
    p.errorStreak = 0;
    state.progress[ruleId] = p;
    persist();
    showToast('Marcada como Dominada');
    view = 'path';
    render();
  } else if (action === 'practice-rule') {
    const ruleId = target.dataset.rule!;
    initSession(getExercisesForRule(state, ruleId), 'Práctica dirigida');
  } else if (action === 'practice-unit') {
    const unitId = target.dataset.unit!;
    const unit = getUnitsForLang(state, state.activeLang).find((u) => u.id === unitId);
    if (!unit) return;
    const pool = getExercisesForLang(state, state.activeLang).filter((ex) => unit.ruleIds.includes(ex.ruleId));
    // Interleave up to 8 exercises covering every rule in the unit first
    const firstPass = unit.ruleIds
      .map((rid) => pool.find((ex) => ex.ruleId === rid))
      .filter((x): x is ExerciseTemplate => Boolean(x));
    const extras = pool.filter((ex) => !firstPass.some((fp) => fp.id === ex.id)).slice(0, 5);
    initSession([...firstPass, ...extras], unit.titleEs);
  } else if (action === 'exit-session') {
    session?.stopListen?.();
    session = null;
    view = 'today';
    render();
  } else if (action === 'toggle-harakat') {
    state.profiles[state.activeLang].scriptPrefs.showHarakat = !state.profiles[state.activeLang].scriptPrefs.showHarakat;
    persist();
    render();
  } else if (action === 'toggle-translit') {
    state.profiles[state.activeLang].scriptPrefs.showTransliteration = !state.profiles[state.activeLang].scriptPrefs.showTransliteration;
    persist();
    render();
  } else if (action === 'toggle-hint' && session) {
    session.showHint = !session.showHint;
    render();
  } else if (action === 'speak-source' && session) {
    const ex = session.queue[session.index];
    speak(ex.targetArabic?.plain ?? ex.targetAnswer, ex.lang, state.profiles[ex.lang].scriptPrefs.speechRate);
  } else if (action === 'speak-text') {
    speak(target.dataset.text ?? '', state.activeLang, state.profiles[state.activeLang].scriptPrefs.speechRate);
  } else if (action === 'select-option' && session && !session.evalResult) {
    session.selectedOption = target.dataset.option ?? '';
    render();
  } else if (action === 'pick-chip' && session && !session.evalResult) {
    const idx = Number(target.dataset.idx);
    if (!session.selectedChips.includes(idx)) {
      session.selectedChips.push(idx);
      render();
    }
  } else if (action === 'remove-chip' && session && !session.evalResult) {
    session.selectedChips.splice(Number(target.dataset.pos), 1);
    render();
  } else if (action === 'insert-key' && session && !session.evalResult) {
    session.textInput += target.dataset.key ?? '';
    render();
    const inp = document.getElementById('answer-input') as HTMLTextAreaElement | null;
    if (inp) {
      inp.focus();
      inp.selectionStart = inp.selectionEnd = inp.value.length;
    }
  } else if (action === 'voice-input' && session && !session.evalResult) {
    if (session.isListening) {
      session.stopListen?.();
      session.isListening = false;
      render();
      return;
    }
    session.isListening = true;
    session.stopListen = listenOnce(
      state.activeLang,
      (t) => {
        if (session) session.textInput = t;
      },
      () => {
        if (session) {
          session.isListening = false;
          session.stopListen = null;
          render();
        }
      }
    );
    render();
  } else if (action === 'check-answer') {
    evaluateCurrent();
  } else if (action === 'rate-and-next') {
    handleRateAndNext(Number(target.dataset.rating) as 1 | 2 | 3 | 4);
  } else if (action === 'retry-new-sentence' && session) {
    const ruleId = target.dataset.rule!;
    const currentId = session.queue[session.index].id;
    const alt = getExercisesForRule(state, ruleId).find((x) => x.id !== currentId);
    if (alt) {
      session.queue.splice(session.index + 1, 0, alt);
      session.index += 1;
      prepareCurrentItem();
      render();
    }
  } else if (action === 'open-custom-modal') {
    showCustomModal = true;
    render();
  } else if (action === 'close-modal' || (action === 'close-modal-backdrop' && e.target === target)) {
    showCustomModal = false;
    render();
  } else if (action === 'export-json') {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qalam-backup-${todayStamp()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON descargado');
  } else if (action === 'cloud-google') {
    void signInWithGoogle().then((r) => {
      if (!r.ok) showToast(r.message);
    });
  } else if (action === 'cloud-magic-link') {
    const email = (document.getElementById('cloud-email') as HTMLInputElement | null)?.value.trim() ?? '';
    if (!email) {
      showToast('Escribe tu correo primero');
      return;
    }
    void signInWithMagicLink(email).then((r) => showToast(r.message));
  } else if (action === 'cloud-sync-now' && cloudUser) {
    syncBusy = true;
    render();
    void pushCloudState(cloudUser.id, state).then((ok) => {
      syncBusy = false;
      showToast(ok ? 'Sincronizado con Supabase' : 'Error al sincronizar');
      render();
    });
  } else if (action === 'cloud-logout') {
    void signOutCloud().then(() => {
      cloudUser = null;
      showToast('Sesión cerrada');
      render();
    });
  }
});

async function boot(): Promise<void> {
  state = await loadState();
  applyTheme();
  if (!state.onboardingDone && Object.keys(state.progress).length === 0) {
    showOnboarding = true;
  }
  render();

  if (isCloudConfigured()) {
    cloudUser = await getSignedInUser();
    if (cloudUser) {
      const remote = await pullCloudState(cloudUser.id);
      if (remote && Object.keys(remote.state.progress ?? {}).length >= Object.keys(state.progress).length) {
        state = mergeDefaults(remote.state);
        applyTheme();
        void saveState(state);
      } else {
        void pushCloudState(cloudUser.id, state);
      }
      render();
    }
  }

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

void boot();
