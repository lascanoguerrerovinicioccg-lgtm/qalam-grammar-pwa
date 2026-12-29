import type {
  AppState,
  CefrLevel,
  EvalResult,
  ExerciseMode,
  ExerciseTemplate,
  MasteryStage,
} from '../types';
import { LANGUAGE_PACKS } from '../languages';
import { getRulesForLang } from '../data';
import { previewIntervals } from '../core/fsrsEngine';
import { STAGE_LABELS } from '../core/progress';
import { isVoiceInputSupported } from '../core/speech';
import { icons } from '../core/icons';
import {
  displayScript,
  escapeHtml,
  renderArabicText,
  renderDialogueBlock,
} from './helpers';
import { renderFeedbackSheet } from './sessionFeedback';

export interface StageChange {
  ruleId: string;
  titleEs: string;
  from: MasteryStage;
  to: MasteryStage;
}

export interface SessionState {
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
  stageChanges: StageChange[];
  sessionCorrect: number;
  finishedSummary: {
    total: number;
    correct: number;
    estimatedLevel?: CefrLevel;
    nextRuleId?: string;
    nextRuleTitle?: string;
  } | null;
  isListening: boolean;
  stopListen: (() => void) | null;
}

export const MODE_LABELS: Record<ExerciseMode, string> = {
  error_detective: 'Detectar error',
  blocks: 'Armar oración',
  cloze_dialogue: 'Diálogo',
  transform: 'Transformar',
  production: 'Producción libre',
};

export function renderSessionView(state: AppState, s: SessionState): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];

  if (s.finishedSummary) {
    const pct = Math.round((s.finishedSummary.correct / Math.max(1, s.finishedSummary.total)) * 100);
    return `
      <section class="view-enter surface-card hero-card">
        <span class="hero-kicker">${s.isDiagnostic ? 'Evaluación completada' : 'Sesión completada'}</span>
        <h1>${
          s.isDiagnostic && s.finishedSummary.estimatedLevel
            ? `Nivel aproximado: ${s.finishedSummary.estimatedLevel}`
            : `${pct}% de precisión`
        }</h1>
        <p class="hero-desc">
          Acertaste <strong>${s.finishedSummary.correct} de ${s.finishedSummary.total}</strong> retos.
          ${
            s.isDiagnostic
              ? 'Tus reglas ya quedaron programadas en FSRS: lo que fallaste subió a Puntos Débiles y la Ruta marca tu siguiente paso.'
              : 'Cada regla fue reprogramada automáticamente con FSRS según tu desempeño.'
          }
        </p>

        ${
          s.stageChanges.length
            ? `
          <div>
            <h3 style="margin-bottom:8px">Evolución en esta sesión</h3>
            <div class="stage-up-list">
              ${s.stageChanges
                .slice(0, 6)
                .map(
                  (c) => `
                  <div class="stage-up-row">
                    <strong style="min-width:0">${escapeHtml(c.titleEs)}</strong>
                    <span class="subtle" style="white-space:nowrap">${STAGE_LABELS[c.from]} → <strong>${STAGE_LABELS[c.to]}</strong></span>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }

        <div class="btn-row">
          ${
            s.finishedSummary.nextRuleId
              ? `<button class="btn btn-primary" data-action="open-lesson" data-rule="${s.finishedSummary.nextRuleId}">Siguiente: ${escapeHtml(s.finishedSummary.nextRuleTitle ?? 'Ver lección')} ${icons.arrowRight(15)}</button>`
              : `<button class="btn btn-primary" data-action="goto" data-view="path">Ver mi Ruta</button>`
          }
          <button class="btn btn-secondary" data-action="goto" data-view="progress">Ver Progreso</button>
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
  const rule = getRulesForLang(state, ex.lang).find((r) => r.id === ex.ruleId);
  const intervals = previewIntervals(state.progress[ex.ruleId]);

  const isMcq = ex.mode === 'error_detective' || (ex.mode === 'cloze_dialogue' && Boolean(ex.wrongOptions?.length));
  const canCheck = isMcq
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
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <span class="badge badge-level">${s.isDiagnostic ? 'Diagnóstico' : escapeHtml(pack.shortLabel)} · ${ex.level}</span>
            <span class="badge">${MODE_LABELS[ex.mode]}</span>
          </div>
          <div class="script-bar" style="margin:0">
            ${rule && !s.isDiagnostic ? `<button class="btn btn-ghost btn-sm" data-action="open-peek" data-rule="${rule.id}">${icons.help(14)}<span>Ver regla</span></button>` : ''}
            ${
              pack.supportsHarakat
                ? `
              <button class="btn btn-ghost btn-sm" data-action="toggle-harakat">${prefs.showHarakat ? 'Ocultar vocales' : 'Ver vocales'}</button>
              <button class="btn btn-ghost btn-sm" data-action="toggle-translit">${prefs.showTransliteration ? 'Ocultar latin' : 'Ver latin'}</button>
            `
                : ''
            }
          </div>
        </div>

        <p class="prompt-text">${escapeHtml(ex.promptEs)}</p>

        ${ex.dialogueContext?.length ? renderDialogueBlock(state, ex.dialogueContext, ex.lang, true) : ''}

        ${
          ex.sourceSentence || ex.sourceArabic
            ? `<div class="source-box">
                ${ex.sourceSentence ? `<div class="${isRtl && /[\u0600-\u06FF]/.test(ex.sourceSentence) ? 'rtl-text' : 'ltr-isolate'}">${escapeHtml(displayScript(state, ex.sourceSentence, lang))}</div>` : ''}
                ${ex.sourceArabic ? renderArabicText(state, ex.sourceArabic, lang) : ''}
              </div>`
            : ''
        }

        <div class="audio-controls">
          <button class="btn btn-secondary btn-sm" data-action="speak-source">${icons.volume(16)}<span>Escuchar referencia</span></button>
          ${ex.hintEs && !s.evalResult ? `<button class="btn btn-ghost btn-sm" data-action="toggle-hint">${icons.hint(15)}<span>${s.showHint ? 'Ocultar pista' : 'Ver pista'}</span></button>` : ''}
        </div>

        ${s.showHint && ex.hintEs ? `<div class="hint-box">${escapeHtml(ex.hintEs)}</div>` : ''}

        ${renderExerciseBody(state, ex, s, pack.direction, pack.virtualKeys, isMcq)}

        ${
          !s.evalResult
            ? `<div class="btn-row"><button class="btn btn-primary" id="btn-check-answer" data-action="check-answer" ${canCheck ? '' : 'disabled'}>Evaluar respuesta</button></div>`
            : renderFeedbackSheet(state, ex, s.evalResult, s.isDiagnostic, intervals, isRtl)
        }
      </div>
    </section>
  `;
}

function renderExerciseBody(
  state: AppState,
  ex: ExerciseTemplate,
  s: SessionState,
  dir: 'ltr' | 'rtl',
  virtualKeys: string[],
  isMcq: boolean
): string {
  const isRtl = dir === 'rtl';
  const locked = Boolean(s.evalResult);

  if (isMcq) {
    return `
      <div class="option-list">
        ${(ex.wrongOptions ?? [])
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
                ${escapeHtml(displayScript(state, opt, ex.lang))}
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
                  ${escapeHtml(displayScript(state, s.shuffledBlocks[chipIdx], ex.lang))}
                </button>`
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
                ${escapeHtml(displayScript(state, word, ex.lang))}
              </button>`;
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
