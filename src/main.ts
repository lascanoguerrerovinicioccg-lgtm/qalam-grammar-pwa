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
import './styles/components-layout.css';
import './styles/components-session.css';
import './styles/components-feedback.css';
import './styles/components-lists.css';
import './styles/rtl.css';
import './styles/v2-progress.css';
import './styles/v2-lesson.css';

import { getExercisesForRule, getRulesForLang } from './data';
import { loadState, mergeDefaults, saveState } from './core/storage';
import { icons } from './core/icons';
import { getSignedInUser, isCloudConfigured, pullCloudState, pushCloudState } from './core/cloudSync';
import { applyTheme, createContext } from './core/appContext';
import { bindDynamicInputs, handleDelegatedClick } from './core/domBindings';
import { renderTodayView } from './views/todayView';
import { renderPathView } from './views/pathView';
import { renderLessonView, renderRulePeekSheet } from './views/lessonView';
import { renderProgressView } from './views/progressView';
import { renderCustomModal, renderSettingsView } from './views/settingsView';
import { renderOnboardingModal } from './views/onboardingModal';
import { renderSessionView } from './views/sessionView';

const root = document.getElementById('app')!;

const NAV_ITEMS: Array<{ id: 'today' | 'path' | 'progress' | 'settings'; label: string }> = [
  { id: 'today', label: 'Hoy' },
  { id: 'path', label: 'Ruta' },
  { id: 'progress', label: 'Progreso' },
  { id: 'settings', label: 'Ajustes' },
];

function navIcon(name: 'today' | 'path' | 'progress' | 'settings'): string {
  if (name === 'today') return icons.sparkle(19);
  if (name === 'path') return icons.map(19);
  if (name === 'progress') return icons.barChart(19);
  return icons.settings(19);
}

const ctx = createContext(render);

function render(): void {
  const { state, view } = ctx;
  const activeNav = view === 'lesson' ? 'path' : view === 'session' ? 'today' : view;
  const lessonRule = ctx.activeLessonRuleId
    ? getRulesForLang(state, state.activeLang).find((r) => r.id === ctx.activeLessonRuleId) ?? null
    : null;
  const peekRule = ctx.peekRuleId
    ? getRulesForLang(state, state.activeLang).find((r) => r.id === ctx.peekRuleId) ?? null
    : null;

  let mainHtml = '';
  if (view === 'today') mainHtml = renderTodayView(state);
  else if (view === 'path') mainHtml = renderPathView(state);
  else if (view === 'progress') mainHtml = renderProgressView(state);
  else if (view === 'settings') mainHtml = renderSettingsView(state, ctx.cloudUser, ctx.syncBusy);
  else if (view === 'lesson' && lessonRule) {
    mainHtml = renderLessonView(state, lessonRule, getExercisesForRule(state, lessonRule.id).length);
  } else if (view === 'session' && ctx.session) {
    mainHtml = renderSessionView(state, ctx.session);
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
            ${NAV_ITEMS.map(
              (n) => `<button class="nav-link ${activeNav === n.id ? 'active' : ''}" data-action="goto" data-view="${n.id}">${n.label}</button>`
            ).join('')}
          </nav>
          <div class="topbar-actions">
            <button class="sync-pill ${ctx.cloudUser ? 'online' : ''}" data-action="goto" data-view="settings" title="${ctx.cloudUser ? 'Sincronizado en la nube' : isCloudConfigured() ? 'Supabase listo — inicia sesión' : 'Guardado local'}">
              ${ctx.cloudUser || isCloudConfigured() ? icons.cloud(14) : icons.cloudOff(14)}
              <span>${ctx.cloudUser ? 'Nube' : isCloudConfigured() ? 'Sin sesión' : 'Local'}</span>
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
        ${NAV_ITEMS.map(
          (n) => `
          <button class="bottom-tab ${activeNav === n.id ? 'active' : ''}" data-action="goto" data-view="${n.id}">
            ${navIcon(n.id)}
            <span>${n.label}</span>
          </button>`
        ).join('')}
      </nav>
      ${ctx.showCustomModal ? renderCustomModal(state) : ''}
      ${peekRule ? renderRulePeekSheet(state, peekRule) : ''}
      ${ctx.showOnboarding ? renderOnboardingModal(ctx.onboardingStep) : ''}
    </div>
  `;

  bindDynamicInputs(ctx);
}

root.addEventListener('click', (e) => handleDelegatedClick(ctx, e));

async function boot(): Promise<void> {
  ctx.state = await loadState();
  applyTheme(ctx.state);
  if (!ctx.state.onboardingDone && Object.keys(ctx.state.progress).length === 0) {
    ctx.showOnboarding = true;
  }
  render();

  if (isCloudConfigured()) {
    ctx.cloudUser = await getSignedInUser();
    if (ctx.cloudUser) {
      const remote = await pullCloudState(ctx.cloudUser.id);
      if (remote && Object.keys(remote.state.progress ?? {}).length >= Object.keys(ctx.state.progress).length) {
        ctx.state = mergeDefaults(remote.state);
        applyTheme(ctx.state);
        void saveState(ctx.state);
      } else {
        void pushCloudState(ctx.cloudUser.id, ctx.state);
      }
      render();
    }
  }

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

void boot();
