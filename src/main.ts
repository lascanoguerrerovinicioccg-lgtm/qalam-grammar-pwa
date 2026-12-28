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

import type { User } from '@supabase/supabase-js';
import type {
  AppState,
  ArabicText,
  CefrLevel,
  EvalResult,
  ExerciseMode,
  ExerciseTemplate,
  GrammarRule,
  LangCode,
} from './types';
import { LANGUAGE_PACKS, LANG_ORDER } from './languages';
import { stripArabicDiacritics } from './languages/arz';
import {
  getDiagnosticExercises,
  getExercisesForRule,
  getRulesForLang,
} from './data';
import {
  applyFsrsReview,
  buildSessionQueue,
  estimateCefrLevel,
  getDueRulesCount,
  getWeakSpots,
  newRuleProgress,
  previewIntervals,
} from './core/fsrsEngine';
import { createInitialState, loadState, saveState, todayStamp } from './core/storage';
import { isVoiceInputSupported, listenOnce, speak } from './core/speech';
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

type ViewName = 'today' | 'session' | 'weak' | 'library';

interface SessionState {
  isDiagnostic: boolean;
  label: string;
  queue: ExerciseTemplate[];
  index: number;
  selectedOption: string;
  selectedChips: number[];
  shuffledBlocks: string[];
  textInput: string;
  showHint: boolean;
  evalResult: EvalResult | null;
  diagnosticOutcomes: Array<{ ruleId: string; level: CefrLevel; ok: boolean; errorTag: string }>;
  finishedSummary: {
    total: number;
    correct: number;
    estimatedLevel?: CefrLevel;
  } | null;
  isListening: boolean;
  stopListen: (() => void) | null;
}

const MODE_LABELS: Record<ExerciseMode, string> = {
  error_detective: 'Detectar error',
  blocks: 'Armar oración',
  transform: 'Transformar',
  production: 'Producción libre',
};

let state: AppState = createInitialState();
let view: ViewName = 'today';
let session: SessionState | null = null;
let libraryFilter: 'ALL' | CefrLevel = 'ALL';
let showCustomModal = false;
let toastTimer: number | null = null;
let cloudUser: User | null = null;
let syncBusy = false;

const root = document.getElementById('app')!;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg: string): void {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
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
  if (cloudUser) {
    void pushCloudState(cloudUser.id, state);
  }
}

function recordDailyActivity(): void {
  const today = todayStamp();
  if (state.lastStudyDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStamp = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    state.streakDays = state.lastStudyDate === yStamp ? state.streakDays + 1 : 1;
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
    finishedSummary: null,
    isListening: false,
    stopListen: null,
  };
  view = 'session';
  render();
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

function displayScript(text: string, lang: LangCode): string {
  if (lang === 'arz' && !state.profiles.arz.scriptPrefs.showHarakat) {
    return stripArabicDiacritics(text);
  }
  return text;
}

function renderArabicText(ar: ArabicText, lang: LangCode, className = ''): string {
  const prefs = state.profiles[lang].scriptPrefs;
  const main = prefs.showHarakat ? ar.vocalized : ar.plain;
  return `
    <div class="arabic-stack ${className}">
      <span class="rtl-text">${escapeHtml(main)}</span>
      ${prefs.showTransliteration && ar.translit ? `<span class="translit-line">${escapeHtml(ar.translit)}</span>` : ''}
    </div>
  `;
}

function navIcon(name: ViewName): string {
  if (name === 'today') return icons.sparkle(19);
  if (name === 'session') return icons.play(19);
  if (name === 'weak') return icons.alert(19);
  return icons.book(19);
}

function renderMasteryRing(mastered: number, total: number): string {
  const pct = total > 0 ? Math.min(100, Math.round((mastered / total) * 100)) : 0;
  const r = 27;
  const c = 2 * Math.PI * r;
  const dash = c - (pct / 100) * c;
  return `
    <div class="ring-wrap" aria-label="${pct}% dominado">
      <svg width="68" height="68" viewBox="0 0 68 68" style="transform:rotate(-90deg)">
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="var(--bg-subtle)" stroke-width="6" />
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="var(--primary)" stroke-width="6" stroke-linecap="round"
          stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${dash.toFixed(1)}" />
      </svg>
      <div class="ring-label">${pct}%<small>meta</small></div>
    </div>
  `;
}

const PILL_NAMES: Record<LangCode, string> = {
  en: 'Inglés',
  'pt-BR': 'Portugués',
  arz: 'Egipcio',
};

function renderLangStrip(): string {
  return `
    <div class="lang-strip" role="tablist" aria-label="Idioma activo">
      ${LANG_ORDER.map((code) => {
        const pack = LANGUAGE_PACKS[code];
        const lvl = state.profiles[code].estimatedLevel;
        const active = state.activeLang === code;
        return `
          <button class="lang-pill ${active ? 'active' : ''}" data-action="set-lang" data-lang="${code}" role="tab" aria-selected="${active}" aria-label="${escapeHtml(pack.name)}">
            <span>${PILL_NAMES[code]}</span>
            <span class="lang-tag">${lvl ?? pack.shortLabel}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function renderToday(): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];
  const profile = state.profiles[lang];
  const rules = getRulesForLang(state, lang);
  const due = getDueRulesCount(state, lang);
  const weak = getWeakSpots(state, lang, 5);
  const mastered = rules.filter((r) => {
    const p = state.progress[r.id];
    return p && p.card.stability >= 7 && p.card.state === 2;
  }).length;
  const unseen = rules.filter((r) => !state.progress[r.id]).length;

  return `
    <section class="view-enter">
      ${renderLangStrip()}

      ${
        !profile.diagnosticDone
          ? `
        <div class="diagnostic-banner">
          <div>
            <strong>Aproxima tu nivel en ${escapeHtml(pack.name)}</strong>
            <p>Antes de empezar, haz la evaluación diagnóstica rápida (${getDiagnosticExercises(state, lang).length} retos) para ajustar tu nivel CEFR y programar en FSRS solo lo que necesitas reforzar.</p>
          </div>
          <div class="btn-row">
            <button class="btn btn-ochre btn-sm" id="btn-start-diagnostic" data-action="start-diagnostic">Hacer evaluación inicial</button>
            <button class="btn btn-ghost btn-sm" data-action="skip-diagnostic">Saltar por ahora</button>
          </div>
        </div>
      `
          : ''
      }

      <div class="surface-card hero-card">
        <div class="hero-header-row">
          <div style="min-width:0">
            <span class="hero-kicker">${escapeHtml(pack.nativeName)} · ${profile.estimatedLevel ? `Nivel estimado ${profile.estimatedLevel}` : escapeHtml(pack.badgeDesc)}</span>
            <h1 style="margin-top:6px">${
              due > 0
                ? `${due} ${due === 1 ? 'regla lista' : 'reglas listas'} para repasar hoy`
                : unseen > 0
                ? 'Tu sesión diaria está lista'
                : 'Al día en este idioma'
            }</h1>
          </div>
          ${renderMasteryRing(mastered, rules.length)}
        </div>
        <p class="hero-desc">
          Sesiones cortas de producción real con repetición espaciada <strong>FSRS</strong>: si fallas una estructura, volverá mañana con una frase distinta.
        </p>
        <div class="btn-row">
          <button class="btn btn-primary" id="btn-start-session" data-action="start-session">
            ${due > 0 ? `Empezar repaso (${Math.min(8, due + 2)} retos)` : 'Practicar sesión (8 retos)'}
          </button>
          ${
            profile.diagnosticDone
              ? `<button class="btn btn-secondary" data-action="start-diagnostic">Re-evaluar nivel</button>`
              : ''
          }
        </div>
        <div class="metrics-row">
          <div>
            <div class="metric-val">${state.streakDays}</div>
            <div class="metric-lbl">días de racha</div>
          </div>
          <div>
            <div class="metric-val">${state.todayCount}</div>
            <div class="metric-lbl">retos hoy</div>
          </div>
          <div>
            <div class="metric-val">${mastered}/${rules.length}</div>
            <div class="metric-lbl">dominadas</div>
          </div>
        </div>
      </div>

      ${
        weak.length
          ? `
        <div class="section-head" style="margin-top: 20px;">
          <h2>Tus puntos débiles</h2>
          <button class="btn btn-ghost btn-sm" data-action="goto" data-view="weak">Ver todos</button>
        </div>
        <div class="rule-list">
          ${weak.slice(0, 2).map((p) => {
            const rule = rules.find((r) => r.id === p.ruleId);
            if (!rule) return '';
            return `
              <div class="rule-item">
                <div class="rule-item-head">
                  <h3>${escapeHtml(rule.titleEs)}</h3>
                  <span class="badge badge-err">${p.card.lapses + p.errorStreak} fallos</span>
                </div>
                <p class="subtle" style="margin:0">${escapeHtml(rule.contrastEs)}</p>
                <div class="btn-row" style="margin-top:4px">
                  <button class="btn btn-secondary btn-sm" data-action="practice-rule" data-rule="${rule.id}">Reforzar ahora</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `
          : `
        <div class="rule-item" style="margin-top: 14px;">
          <h3>Cómo sacarle provecho en el celular</h3>
          <p class="subtle" style="margin:0">
            Instala esta app desde el menú del navegador («Agregar a pantalla de inicio»). En árabe egipcio puedes alternar <strong>vocales (harakat)</strong> y <strong>transliteración</strong>, o responder en letras latinas si no tienes teclado árabe.
          </p>
        </div>
      `
      }
    </section>
  `;
}

function renderSession(): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];
  if (!session) {
    initSession(buildSessionQueue(state, lang, 8), `Sesión ${pack.name}`);
  }
  const s = session!;

  if (s.finishedSummary) {
    const pct = Math.round((s.finishedSummary.correct / Math.max(1, s.finishedSummary.total)) * 100);
    return `
      <section class="view-enter surface-card hero-card">
        <span class="hero-kicker">${s.isDiagnostic ? 'Evaluación completada' : 'Sesión completada'}</span>
        <h1>${s.isDiagnostic && s.finishedSummary.estimatedLevel ? `Nivel aproximado: ${s.finishedSummary.estimatedLevel}` : `${pct}% de precisión`}</h1>
        <p class="hero-desc">
          Acertaste <strong>${s.finishedSummary.correct} de ${s.finishedSummary.total}</strong> retos.
          ${
            s.isDiagnostic
              ? 'Tus reglas ya quedaron programadas en FSRS: las que acertaste pasarán a repaso lejano y las que fallaste ya aparecen en Puntos Débiles.'
              : 'Cada regla fue reprogramada automáticamente con FSRS según tu desempeño.'
          }
        </p>
        <div class="btn-row">
          <button class="btn btn-primary" data-action="goto" data-view="today">Volver a Inicio</button>
          <button class="btn btn-secondary" data-action="goto" data-view="weak">Ver Puntos Débiles</button>
        </div>
      </section>
    `;
  }

  const ex = s.queue[s.index];
  if (!ex) {
    return `<div class="surface-card empty-state"><p>No hay ejercicios disponibles.</p></div>`;
  }
  const progressPct = Math.round((s.index / Math.max(1, s.queue.length)) * 100);
  const isRtl = pack.direction === 'rtl';
  const prefs = state.profiles[lang].scriptPrefs;
  const ruleProgress = state.progress[ex.ruleId];
  const intervals = previewIntervals(ruleProgress);

  const canCheck =
    ex.mode === 'error_detective'
      ? s.selectedOption.length > 0
      : ex.mode === 'blocks'
      ? s.selectedChips.length > 0
      : s.textInput.trim().length > 0;

  return `
    <section class="view-enter">
      <div class="session-head">
        <button class="icon-btn" data-action="exit-session" aria-label="Salir de la sesión">${icons.close(18)}</button>
        <div class="progress-track" aria-label="Progreso">
          <div class="progress-fill" style="width:${progressPct}%"></div>
        </div>
        <span class="subtle" style="font-variant-numeric:tabular-nums">${s.index + 1}/${s.queue.length}</span>
      </div>

      <div class="surface-card">
        <div class="mode-line">
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="badge badge-level">${s.isDiagnostic ? 'Diagnóstico' : escapeHtml(pack.shortLabel)} · ${ex.level}</span>
            <span class="badge">${MODE_LABELS[ex.mode]}</span>
          </div>
          ${
            pack.supportsHarakat
              ? `
            <div class="script-bar" style="margin:0">
              <button class="btn btn-ghost btn-sm" data-action="toggle-harakat">${prefs.showHarakat ? 'Ocultar vocales' : 'Ver vocales'}</button>
              <button class="btn btn-ghost btn-sm" data-action="toggle-translit">${prefs.showTransliteration ? 'Ocultar latin' : 'Ver latin'}</button>
            </div>
          `
              : ''
          }
        </div>

        <p class="prompt-text">${escapeHtml(ex.promptEs)}</p>

        ${
          ex.sourceSentence || ex.sourceArabic
            ? `<div class="source-box">
                ${ex.sourceSentence ? `<div class="${isRtl && /[\u0600-\u06FF]/.test(ex.sourceSentence) ? 'rtl-text' : 'ltr-isolate'}">${escapeHtml(displayScript(ex.sourceSentence, lang))}</div>` : ''}
                ${ex.sourceArabic ? renderArabicText(ex.sourceArabic, lang) : ''}
              </div>`
            : ''
        }

        <div class="audio-controls">
          <button class="btn btn-secondary btn-sm" data-action="speak-source">${icons.volume(16)}<span>Escuchar referencia</span></button>
          ${ex.hintEs && !s.evalResult ? `<button class="btn btn-ghost btn-sm" data-action="toggle-hint">${icons.hint(15)}<span>${s.showHint ? 'Ocultar pista' : 'Ver pista'}</span></button>` : ''}
        </div>

        ${s.showHint && ex.hintEs ? `<div class="hint-box">${escapeHtml(ex.hintEs)}</div>` : ''}

        ${renderExerciseBody(ex, s, pack.direction, pack.virtualKeys)}

        ${
          !s.evalResult
            ? `
          <div class="btn-row">
            <button class="btn btn-primary" id="btn-check-answer" data-action="check-answer" ${canCheck ? '' : 'disabled'}>Evaluar respuesta</button>
          </div>
        `
            : renderFeedback(ex, s.evalResult, s.isDiagnostic, intervals, isRtl)
        }
      </div>
    </section>
  `;
}

function renderExerciseBody(
  ex: ExerciseTemplate,
  s: SessionState,
  dir: 'ltr' | 'rtl',
  virtualKeys: string[]
): string {
  const isRtl = dir === 'rtl';
  const locked = Boolean(s.evalResult);

  if (ex.mode === 'error_detective') {
    const opts = ex.wrongOptions ?? [];
    return `
      <div class="option-list">
        ${opts
          .map((opt) => {
            const hasAr = /[\u0600-\u06FF]/.test(opt);
            return `
              <button
                class="option-card ${s.selectedOption === opt ? 'selected' : ''} ${hasAr ? 'rtl-text' : ''}"
                dir="${hasAr ? 'rtl' : 'ltr'}"
                data-action="select-option"
                data-option="${escapeHtml(opt)}"
                ${locked ? 'disabled' : ''}
              >
                ${escapeHtml(displayScript(opt, ex.lang))}
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  if (ex.mode === 'blocks') {
    return `
      <div class="answer-tray ${isRtl ? 'rtl-tray' : ''}" aria-label="Tu oración">
        ${
          s.selectedChips.length
            ? s.selectedChips
                .map(
                  (chipIdx, pos) => `
                <button class="chip-btn selected ${isRtl ? 'rtl-chip' : ''}" data-action="remove-chip" data-pos="${pos}" ${locked ? 'disabled' : ''}>
                  ${escapeHtml(displayScript(s.shuffledBlocks[chipIdx], ex.lang))}
                </button>
              `
                )
                .join('')
            : `<span class="subtle">Toca los bloques en orden…</span>`
        }
      </div>
      <div class="chip-bank ${isRtl ? 'rtl-bank' : ''}">
        ${s.shuffledBlocks
          .map((word, idx) => {
            const used = s.selectedChips.includes(idx);
            return `
              <button class="chip-btn ${used ? 'used' : ''} ${isRtl ? 'rtl-chip' : ''}" data-action="pick-chip" data-idx="${idx}" ${used || locked ? 'disabled' : ''}>
                ${escapeHtml(displayScript(word, ex.lang))}
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  const voiceOk = isVoiceInputSupported();
  return `
    <div>
      <textarea
        id="answer-input"
        class="answer-input ${isRtl ? 'rtl-input' : ''}"
        rows="2"
        placeholder="${isRtl ? 'اكتب بالعربية أو اكتب باللاتينية (ej. ana bashtaghal hena)' : 'Escribe tu respuesta aquí…'}"
        ${locked ? 'disabled' : ''}
      >${escapeHtml(s.textInput)}</textarea>
      <div class="virtual-keys">
        ${virtualKeys
          .map(
            (k) => `<button class="vkey" type="button" data-action="insert-key" data-key="${escapeHtml(k)}" ${locked ? 'disabled' : ''}>${escapeHtml(k)}</button>`
          )
          .join('')}
        ${
          voiceOk
            ? `<button class="btn btn-secondary btn-sm" type="button" data-action="voice-input" ${locked ? 'disabled' : ''}>${s.isListening ? `${icons.stop(14)}<span>Escuchando…</span>` : `${icons.mic(15)}<span>Dictar</span>`}</button>`
            : ''
        }
      </div>
    </div>
  `;
}

function renderFeedback(
  ex: ExerciseTemplate,
  res: EvalResult,
  isDiagnostic: boolean,
  intervals: Record<1 | 2 | 3 | 4, string>,
  isRtl: boolean
): string {
  const title =
    res.status === 'correct'
      ? res.isAlternative
        ? 'Correcto (alternativa natural)'
        : 'Correcto'
      : res.status === 'partial'
      ? res.missingDiacriticsOnly
        ? 'Estructura correcta — cuida acentos'
        : 'Casi correcto'
      : 'Revisemos este patrón';

  const hasAnother = getExercisesForRule(state, ex.ruleId).length > 1;
  const diffHtml = res.diffTokens
    .map((t) =>
      t.type === 'ok'
        ? `<span>${escapeHtml(t.text)}</span>`
        : t.type === 'remove'
        ? `<span class="tok-remove">${escapeHtml(t.text)}</span>`
        : `<span class="tok-add">${escapeHtml(t.text)}</span>`
    )
    .join(' ');

  return `
    <div class="feedback-sheet ${res.status}" role="status" aria-live="polite">
      <div class="feedback-title">
        <span>${title}</span>
        <span class="badge">${res.score}%</span>
      </div>

      <div class="diff-line ${isRtl && /[\u0600-\u06FF]/.test(res.corrected) ? 'rtl-diff' : ''}">
        ${diffHtml}
      </div>

      ${res.correctedArabic ? renderArabicText(res.correctedArabic, ex.lang) : `<div class="subtle"><strong>Referencia:</strong> ${escapeHtml(res.corrected)}</div>`}

      <p style="margin:0;font-size:0.93rem">${escapeHtml(res.explanationEs)}</p>

      ${
        isDiagnostic
          ? `
        <div class="btn-row">
          <button class="btn btn-primary" id="btn-next-item" data-action="rate-and-next" data-rating="${res.status === 'correct' ? 3 : 1}">Siguiente reto →</button>
        </div>
      `
          : `
        <div>
          <div class="subtle" style="margin-bottom:6px">Califica qué tan fácil te salió (FSRS programa el próximo repaso):</div>
          <div class="fsrs-grid">
            ${([1, 2, 3, 4] as const)
              .map((rating) => {
                const labels = { 1: 'Otra vez', 2: 'Difícil', 3: 'Bien', 4: 'Fácil' };
                return `
                  <button class="fsrs-btn ${res.suggestedRating === rating ? 'suggested' : ''}" data-action="rate-and-next" data-rating="${rating}">
                    ${labels[rating]}
                    <span>${intervals[rating]}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
        ${
          res.status !== 'correct' && hasAnother
            ? `<button class="btn btn-ghost btn-sm" data-action="retry-new-sentence" data-rule="${ex.ruleId}">Reintentar esta regla con frase nueva</button>`
            : ''
        }
      `
      }
    </div>
  `;
}

function renderWeakSpots(): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];
  const rules = getRulesForLang(state, lang);
  const weak = getWeakSpots(state, lang, 10);

  return `
    <section class="view-enter">
      ${renderLangStrip()}
      <div class="section-head">
        <div>
          <h1>Puntos débiles</h1>
          <p class="subtle" style="margin:2px 0 0">${escapeHtml(pack.name)} · Reglas con fallos o menor estabilidad FSRS</p>
        </div>
      </div>

      ${
        !weak.length
          ? `
        <div class="surface-card empty-state">
          <h2>Sin puntos críticos aún</h2>
          <p>Completa la evaluación diagnóstica o una sesión diaria y aquí aparecerán las estructuras que más te cuestan.</p>
          <button class="btn btn-primary" data-action="start-session">Empezar sesión</button>
        </div>
      `
          : `
        <div class="rule-list">
          ${weak
            .map((p) => {
              const rule = rules.find((r) => r.id === p.ruleId);
              if (!rule) return '';
              const acc = p.attempts ? Math.round((p.correctCount / p.attempts) * 100) : 0;
              return `
                <div class="rule-item">
                  <div class="rule-item-head">
                    <h3>${escapeHtml(rule.titleEs)}</h3>
                    <span class="badge badge-err">${acc}% acierto</span>
                  </div>
                  <div class="rule-meta">
                    <span class="badge badge-level">${rule.level}</span>
                    <span class="badge">${p.card.lapses} lapsos</span>
                    <span class="badge">estab. ${p.card.stability.toFixed(1)}d</span>
                  </div>
                  <p style="margin:4px 0 0;font-size:0.9rem">${escapeHtml(rule.contrastEs)}</p>
                  ${
                    rule.exampleArabic
                      ? renderArabicText(rule.exampleArabic, lang)
                      : `<p class="subtle" style="margin:0">Ej.: <strong>${escapeHtml(rule.exampleTarget)}</strong> — ${escapeHtml(rule.exampleEs)}</p>`
                  }
                  <div class="btn-row" style="margin-top:6px">
                    <button class="btn btn-secondary btn-sm" data-action="practice-rule" data-rule="${rule.id}">Practicar regla</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      }
    </section>
  `;
}

function renderCloudCard(): string {
  const configured = isCloudConfigured();
  if (!configured) {
    return `
      <div class="surface-card" style="margin-bottom:16px">
        <div class="rule-item-head">
          <h2>Sincronización en la nube</h2>
          <span class="badge">${icons.cloudOff(13)}<span>Local</span></span>
        </div>
        <p class="subtle" style="margin:6px 0 0">
          Modo <strong>local-first (IndexedDB)</strong> activo. Para sincronizar celular ↔ laptop con tu cuenta, añade <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> en Vercel y ejecuta <code>supabase/schema.sql</code>.
        </p>
      </div>
    `;
  }
  if (cloudUser) {
    return `
      <div class="surface-card" style="margin-bottom:16px">
        <div class="rule-item-head">
          <h2>Sincronización en la nube</h2>
          <span class="badge badge-ok">${icons.cloud(13)}<span>Conectado</span></span>
        </div>
        <p class="sync-status-line">Cuenta: <strong>${escapeHtml(cloudUser.email ?? 'Usuario')}</strong></p>
        <div class="btn-row" style="margin-top:10px">
          <button class="btn btn-secondary btn-sm" data-action="cloud-sync-now" ${syncBusy ? 'disabled' : ''}>${icons.retry(14)}<span>${syncBusy ? 'Sincronizando…' : 'Sincronizar ahora'}</span></button>
          <button class="btn btn-ghost btn-sm" data-action="cloud-logout">Cerrar sesión</button>
        </div>
      </div>
    `;
  }
  return `
    <div class="surface-card" style="margin-bottom:16px">
      <div class="rule-item-head">
        <h2>Sincronización en la nube</h2>
        <span class="badge badge-warn">${icons.cloud(13)}<span>Sin sesión</span></span>
      </div>
      <p class="subtle" style="margin:6px 0 0">Inicia sesión para respaldar y sincronizar tu progreso FSRS entre celular y laptop.</p>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn btn-primary btn-sm" data-action="cloud-google">Continuar con Google</button>
      </div>
      <div class="cloud-form">
        <input id="cloud-email" type="email" placeholder="lascanoguerrerovinicioc.cg@gmail.com" />
        <button class="btn btn-secondary btn-sm" data-action="cloud-magic-link">Enviar enlace</button>
      </div>
    </div>
  `;
}

function renderLibrary(): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];
  const profile = state.profiles[lang];
  const rules = getRulesForLang(state, lang).filter(
    (r) => libraryFilter === 'ALL' || r.level === libraryFilter
  );
  const levels: Array<'ALL' | CefrLevel> = lang === 'arz' ? ['ALL', 'A1', 'A2'] : ['ALL', 'A1', 'A2', 'B1', 'B2'];

  return `
    <section class="view-enter">
      ${renderLangStrip()}
      <div class="section-head">
        <div>
          <h1>Biblioteca y ajustes</h1>
          <p class="subtle" style="margin:2px 0 0">${escapeHtml(pack.name)} · ${rules.length} reglas</p>
        </div>
        <button class="btn btn-primary btn-sm" data-action="open-custom-modal">${icons.plus(15)}<span>Regla propia</span></button>
      </div>

      ${renderCloudCard()}

      <div class="surface-card" style="margin-bottom:16px">
        <h2 style="margin-bottom:8px">Preferencias (${escapeHtml(pack.shortLabel)})</h2>
        ${
          pack.supportsHarakat
            ? `
          <div class="toggle-row">
            <div>
              <strong>Mostrar vocales (harakat)</strong>
              <div class="subtle">Apágalo para entrenar lectura egipcia real.</div>
            </div>
            <input type="checkbox" class="switch" data-action="toggle-harakat" ${profile.scriptPrefs.showHarakat ? 'checked' : ''} />
          </div>
          <div class="toggle-row">
            <div>
              <strong>Mostrar transliteración latina</strong>
              <div class="subtle">Ayuda inicial mientras fijas el alfabeto árabe.</div>
            </div>
            <input type="checkbox" class="switch" data-action="toggle-translit" ${profile.scriptPrefs.showTransliteration ? 'checked' : ''} />
          </div>
        `
            : ''
        }
        <div class="toggle-row">
          <div>
            <strong>Evaluación de nivel</strong>
            <div class="subtle">${profile.estimatedLevel ? `Estimado actual: ${profile.estimatedLevel}` : 'Aún no realizada'}</div>
          </div>
          <button class="btn btn-secondary btn-sm" data-action="start-diagnostic">Evaluar</button>
        </div>
        <div class="toggle-row">
          <div>
            <strong>Respaldo de progreso (JSON)</strong>
            <div class="subtle">Exporta o importa tus repasos entre laptop y celular.</div>
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-secondary btn-sm" data-action="export-json">${icons.download(14)}<span>Exportar</span></button>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">
              ${icons.upload(14)}<span>Importar</span>
              <input id="import-file" type="file" accept="application/json" class="sr-only" />
            </label>
          </div>
        </div>
      </div>

      <div class="filter-row">
        ${levels
          .map(
            (lvl) => `<button class="chip-btn ${libraryFilter === lvl ? 'selected' : ''}" style="min-height:36px;padding:4px 12px;font-size:0.84rem" data-action="filter-lib" data-level="${lvl}">${lvl === 'ALL' ? 'Todos' : lvl}</button>`
          )
          .join('')}
      </div>

      <div class="rule-list">
        ${rules
          .map((r) => {
            const p = state.progress[r.id];
            const status = !p ? 'Nueva' : p.card.stability >= 7 ? 'Dominada' : 'En repaso';
            const badgeCls = !p ? '' : p.card.stability >= 7 ? 'badge-ok' : 'badge-warn';
            return `
              <div class="rule-item">
                <div class="rule-item-head">
                  <h3>${escapeHtml(r.titleEs)} ${r.isCustom ? '<span class="badge">Propia</span>' : ''}</h3>
                  <span class="badge ${badgeCls}">${status}</span>
                </div>
                <div class="rule-meta">
                  <span class="badge badge-level">${r.level}</span>
                  <span class="subtle">${escapeHtml(r.pattern)}</span>
                </div>
                <p class="subtle" style="margin:2px 0 0">${escapeHtml(r.ruleMiniEs)}</p>
                ${
                  r.exampleArabic
                    ? renderArabicText(r.exampleArabic, lang)
                    : `<p style="margin:2px 0 0;font-size:0.9rem"><strong>${escapeHtml(r.exampleTarget)}</strong> — <span class="muted">${escapeHtml(r.exampleEs)}</span></p>`
                }
                <div class="btn-row" style="margin-top:4px">
                  <button class="btn btn-secondary btn-sm" data-action="practice-rule" data-rule="${r.id}">Practicar</button>
                  <button class="btn btn-ghost btn-sm" data-action="speak-text" data-text="${escapeHtml(r.exampleTarget)}">${icons.volume(15)}<span>Audio</span></button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}

function renderCustomModal(): string {
  if (!showCustomModal) return '';
  const pack = LANGUAGE_PACKS[state.activeLang];
  return `
    <div class="modal-backdrop" data-action="close-modal-backdrop">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Agregar regla propia">
        <div class="section-head">
          <h2>Agregar regla o error propio (${escapeHtml(pack.shortLabel)})</h2>
          <button class="icon-btn" data-action="close-modal" aria-label="Cerrar">${icons.close(18)}</button>
        </div>
        <form id="custom-rule-form">
          <div class="field">
            <label for="cr-title">Título breve</label>
            <input id="cr-title" required placeholder="Ej.: Uso de 'actually' vs 'currently'" />
          </div>
          <div class="field">
            <label for="cr-level">Nivel</label>
            <select id="cr-level">
              <option value="A1">A1</option>
              <option value="A2" selected>A2</option>
              <option value="B1">B1</option>
              <option value="B2">B2</option>
            </select>
          </div>
          <div class="field">
            <label for="cr-prompt">Frase en español (tu reto)</label>
            <input id="cr-prompt" required placeholder="Ej.: Actualmente trabajo desde casa." />
          </div>
          <div class="field">
            <label for="cr-target">Respuesta correcta en ${escapeHtml(pack.name)}</label>
            <input id="cr-target" required class="${pack.direction === 'rtl' ? 'rtl-input' : ''}" placeholder="${pack.direction === 'rtl' ? 'انا بشتغل من البيت' : 'Currently I work from home.'}" />
          </div>
          <div class="field">
            <label for="cr-note">Por qué te equivocas (contraste en 1–2 líneas)</label>
            <textarea id="cr-note" rows="2" required placeholder="Ej.: 'actually' significa 'en realidad', no 'actualmente'."></textarea>
          </div>
          <div class="btn-row">
            <button type="submit" class="btn btn-primary">Guardar y programar en FSRS</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function render(): void {
  const navItems: Array<{ id: ViewName; label: string }> = [
    { id: 'today', label: 'Hoy' },
    { id: 'session', label: 'Práctica' },
    { id: 'weak', label: 'Débiles' },
    { id: 'library', label: 'Biblioteca' },
  ];

  const mainHtml =
    view === 'today'
      ? renderToday()
      : view === 'session'
      ? renderSession()
      : view === 'weak'
      ? renderWeakSpots()
      : renderLibrary();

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
                (n) => `<button class="nav-link ${view === n.id ? 'active' : ''}" data-action="goto" data-view="${n.id}">${n.label}</button>`
              )
              .join('')}
          </nav>
          <div class="topbar-actions">
            <button class="sync-pill ${cloudUser ? 'online' : ''}" data-action="goto" data-view="library" title="${cloudUser ? 'Sincronizado en la nube' : isCloudConfigured() ? 'Supabase listo — inicia sesión' : 'Guardado local'}">
              ${cloudUser || isCloudConfigured() ? icons.cloud(14) : icons.cloudOff(14)}
              <span>${cloudUser ? 'Nube' : isCloudConfigured() ? 'Sin sesión' : 'Local'}</span>
            </button>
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
            <button class="bottom-tab ${view === n.id ? 'active' : ''}" data-action="goto" data-view="${n.id}">
              ${navIcon(n.id)}
              <span>${n.label}</span>
            </button>
          `
          )
          .join('')}
      </nav>
      ${renderCustomModal()}
    </div>
  `;

  bindDynamicInputs();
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

  const importFile = document.getElementById('import-file') as HTMLInputElement | null;
  if (importFile) {
    importFile.addEventListener('change', async () => {
      const f = importFile.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text()) as AppState;
        state = { ...createInitialState(), ...parsed };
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
      const newRule: GrammarRule = {
        id,
        lang,
        level,
        titleEs: title,
        pattern: 'Regla personalizada',
        ruleMiniEs: note,
        contrastEs: note,
        errorTag: `custom_${lang}`,
        exampleTarget: target,
        exampleEs: prompt,
        isCustom: true,
      };
      const newEx: ExerciseTemplate = {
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
      state.customRules.unshift(newRule);
      state.customExercises.unshift(newEx);
      state.progress[id] = newRuleProgress(id, lang);
      persist();
      showCustomModal = false;
      showToast('Regla guardada y lista para repaso');
      render();
    });
  }
}

function getCurrentUserAnswer(ex: ExerciseTemplate, s: SessionState): string {
  if (ex.mode === 'error_detective') return s.selectedOption;
  if (ex.mode === 'blocks') return s.selectedChips.map((i) => s.shuffledBlocks[i]).join(' ');
  return s.textInput;
}

function evaluateCurrent(): void {
  if (!session) return;
  const ex = session.queue[session.index];
  const answer = getCurrentUserAnswer(ex, session);
  if (!answer.trim()) return;
  const pack = LANGUAGE_PACKS[ex.lang];
  session.evalResult = pack.checkAnswer(answer, ex);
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

  state.progress[ex.ruleId] = applyFsrsReview(
    state.progress[ex.ruleId],
    ex.ruleId,
    ex.lang,
    rating,
    res?.errorTag
  );
  state.attempts.push({
    id: `att-${Date.now()}`,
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
    const total = session.queue.length;
    const correct = session.isDiagnostic
      ? session.diagnosticOutcomes.filter((o) => o.ok).length
      : state.attempts.slice(-total).filter((a) => a.status === 'correct' || a.rating >= 3).length;

    let est: CefrLevel | undefined;
    if (session.isDiagnostic) {
      est = estimateCefrLevel(ex.lang, session.diagnosticOutcomes);
      state.profiles[ex.lang].estimatedLevel = est;
      state.profiles[ex.lang].diagnosticDone = true;
    }
    session.finishedSummary = { total, correct, estimatedLevel: est };
    persist();
    render();
    return;
  }

  session.index += 1;
  prepareCurrentItem();
  persist();
  render();
  window.scrollTo({ top: 0 });
}

root.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
  if (!target) return;
  const action = target.dataset.action;

  if (action === 'set-lang') {
    state.activeLang = target.dataset.lang as LangCode;
    session = null;
    libraryFilter = 'ALL';
    persist();
    render();
  } else if (action === 'goto') {
    const nextView = target.dataset.view as ViewName;
    if (nextView === 'session' && !session) {
      initSession(buildSessionQueue(state, state.activeLang, 8), `Sesión ${LANGUAGE_PACKS[state.activeLang].name}`);
      return;
    }
    view = nextView;
    render();
  } else if (action === 'toggle-theme') {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    persist();
    render();
  } else if (action === 'start-diagnostic') {
    const diag = getDiagnosticExercises(state, state.activeLang);
    initSession(diag, `Evaluación ${LANGUAGE_PACKS[state.activeLang].name}`, true);
  } else if (action === 'skip-diagnostic') {
    state.profiles[state.activeLang].diagnosticDone = true;
    persist();
    render();
  } else if (action === 'start-session') {
    initSession(buildSessionQueue(state, state.activeLang, 8), `Sesión ${LANGUAGE_PACKS[state.activeLang].name}`);
  } else if (action === 'practice-rule') {
    const ruleId = target.dataset.rule!;
    initSession(buildSessionQueue(state, state.activeLang, 4, ruleId), 'Práctica dirigida');
  } else if (action === 'exit-session') {
    session?.stopListen?.();
    session = null;
    view = 'today';
    render();
  } else if (action === 'toggle-harakat') {
    const prefs = state.profiles[state.activeLang].scriptPrefs;
    prefs.showHarakat = !prefs.showHarakat;
    persist();
    render();
  } else if (action === 'toggle-translit') {
    const prefs = state.profiles[state.activeLang].scriptPrefs;
    prefs.showTransliteration = !prefs.showTransliteration;
    persist();
    render();
  } else if (action === 'toggle-hint' && session) {
    session.showHint = !session.showHint;
    render();
  } else if (action === 'speak-source' && session) {
    const ex = session.queue[session.index];
    const text = ex.targetArabic?.plain ?? ex.targetAnswer;
    speak(text, ex.lang, state.profiles[ex.lang].scriptPrefs.speechRate);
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
    const pos = Number(target.dataset.pos);
    session.selectedChips.splice(pos, 1);
    render();
  } else if (action === 'insert-key' && session && !session.evalResult) {
    const k = target.dataset.key ?? '';
    session.textInput += k;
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
      (transcript) => {
        if (session) session.textInput = transcript;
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
  } else if (action === 'filter-lib') {
    libraryFilter = target.dataset.level as 'ALL' | CefrLevel;
    render();
  } else if (action === 'open-custom-modal') {
    showCustomModal = true;
    render();
  } else if (action === 'close-modal') {
    showCustomModal = false;
    render();
  } else if (action === 'close-modal-backdrop' && e.target === target) {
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
    const emailEl = document.getElementById('cloud-email') as HTMLInputElement | null;
    const email = emailEl?.value.trim() ?? '';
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
  render();

  if (isCloudConfigured()) {
    cloudUser = await getSignedInUser();
    if (cloudUser) {
      const remote = await pullCloudState(cloudUser.id);
      if (remote && Object.keys(remote.state.progress ?? {}).length >= Object.keys(state.progress).length) {
        state = { ...createInitialState(), ...remote.state };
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
