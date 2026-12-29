import type { AppState, GrammarRule } from '../types';
import { LANGUAGE_PACKS } from '../languages';
import { classifyMastery } from '../core/progress';
import { icons } from '../core/icons';
import {
  escapeHtml,
  renderArabicText,
  renderDialogueBlock,
  renderStageBadge,
} from './helpers';

export function renderLessonView(
  state: AppState,
  rule: GrammarRule,
  exerciseCount: number
): string {
  const pack = LANGUAGE_PACKS[rule.lang];
  const stage = classifyMastery(state.progress[rule.id]);
  const prefs = state.profiles[rule.lang].scriptPrefs;

  return `
    <section class="view-enter">
      <div class="session-head">
        <button class="icon-btn" data-action="goto" data-view="path" aria-label="Volver a la ruta">${icons.close(18)}</button>
        <div style="flex:1;min-width:0">
          <span class="badge badge-level">${escapeHtml(pack.shortLabel)} · ${rule.level}</span>
          ${renderStageBadge(stage)}
        </div>
        ${
          pack.supportsHarakat
            ? `<button class="btn btn-ghost btn-sm" data-action="toggle-harakat">${prefs.showHarakat ? 'Ocultar vocales' : 'Ver vocales'}</button>`
            : ''
        }
      </div>

      <div class="surface-card hero-card">
        <div>
          <span class="hero-kicker">Mini-lección (30 seg)</span>
          <h1 style="margin-top:4px">${escapeHtml(rule.titleEs)}</h1>
        </div>

        ${
          rule.formulaParts?.length
            ? `
          <div class="formula-strip" aria-label="Fórmula gramatical">
            ${rule.formulaParts
              .map(
                (p, idx) =>
                  `${idx > 0 ? `<span class="formula-plus">+</span>` : ''}<span class="formula-pill">${escapeHtml(p)}</span>`
              )
              .join('')}
          </div>
        `
            : `<div class="formula-strip"><span class="formula-pill">${escapeHtml(rule.pattern)}</span></div>`
        }

        <p style="margin:0;font-size:0.98rem">${escapeHtml(rule.ruleMiniEs)}</p>

        <div class="contrast-box">
          <strong>Español vs ${escapeHtml(pack.name)}</strong>
          ${escapeHtml(rule.contrastEs)}
        </div>

        <div>
          <div class="section-head" style="margin-bottom:4px">
            <h3>Ejemplo clave</h3>
            <button class="btn btn-ghost btn-sm" data-action="speak-text" data-text="${escapeHtml(rule.exampleTarget)}">${icons.volume(15)}<span>Audio</span></button>
          </div>
          <div class="source-box" style="margin-bottom:0">
            ${
              rule.exampleArabic
                ? renderArabicText(state, rule.exampleArabic, rule.lang)
                : `<div class="dialogue-text">${escapeHtml(rule.exampleTarget)}</div>`
            }
            <div class="dialogue-es" style="margin-top:4px">${escapeHtml(rule.exampleEs)}</div>
          </div>
        </div>

        ${
          rule.dialogue?.length
            ? `
          <div>
            <div class="section-head" style="margin-bottom:2px">
              <h3>${icons.message(16)} Diálogo en contexto</h3>
              ${
                pack.supportsHarakat
                  ? `<button class="btn btn-ghost btn-sm" data-action="toggle-translit">${prefs.showTransliteration ? 'Ocultar latin' : 'Ver latin'}</button>`
                  : ''
              }
            </div>
            ${renderDialogueBlock(state, rule.dialogue, rule.lang)}
          </div>
        `
            : ''
        }

        <div class="btn-row" style="margin-top:6px">
          <button class="btn btn-primary" id="btn-lesson-practice" data-action="practice-rule" data-rule="${rule.id}">
            Practicar esta regla (${exerciseCount} retos) ${icons.arrowRight(16)}
          </button>
          <button class="btn btn-secondary" data-action="mark-known" data-rule="${rule.id}">
            ${icons.checkDouble(15)}<span>Ya la domino</span>
          </button>
        </div>
      </div>
    </section>
  `;
}

export function renderRulePeekSheet(state: AppState, rule: GrammarRule): string {
  const pack = LANGUAGE_PACKS[rule.lang];
  return `
    <div class="modal-backdrop" data-action="close-peek-backdrop">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Referencia rápida de la regla">
        <div class="section-head" style="margin-bottom:8px">
          <div>
            <span class="badge badge-level">${escapeHtml(pack.shortLabel)} · ${rule.level}</span>
            <h2 style="margin-top:6px">${escapeHtml(rule.titleEs)}</h2>
          </div>
          <button class="icon-btn" data-action="close-peek" aria-label="Cerrar">${icons.close(18)}</button>
        </div>
        ${
          rule.formulaParts?.length
            ? `<div class="formula-strip">${rule.formulaParts.map((p, i) => `${i > 0 ? `<span class="formula-plus">+</span>` : ''}<span class="formula-pill">${escapeHtml(p)}</span>`).join('')}</div>`
            : ''
        }
        <p style="margin:6px 0 10px;font-size:0.95rem">${escapeHtml(rule.ruleMiniEs)}</p>
        <div class="contrast-box" style="margin-bottom:12px">
          <strong>Contraste con español</strong>
          ${escapeHtml(rule.contrastEs)}
        </div>
        <div class="source-box" style="margin-bottom:12px">
          ${
            rule.exampleArabic
              ? renderArabicText(state, rule.exampleArabic, rule.lang)
              : `<div class="dialogue-text">${escapeHtml(rule.exampleTarget)}</div>`
          }
          <div class="dialogue-es">${escapeHtml(rule.exampleEs)}</div>
        </div>
        <button class="btn btn-primary" style="width:100%" data-action="close-peek">Volver al ejercicio</button>
      </div>
    </div>
  `;
}
