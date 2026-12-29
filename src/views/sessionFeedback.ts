import type { AppState, EvalResult, ExerciseTemplate } from '../types';
import { getExercisesForRule } from '../data';
import { formatErrorTag } from '../data/errorLabels';
import { escapeHtml, renderArabicText } from './helpers';

export function renderFeedbackSheet(
  state: AppState,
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
        <span style="display:flex;gap:6px;align-items:center">
          ${res.evaluatedByAi ? `<span class="badge">IA${res.aiProvider ? ` · ${escapeHtml(res.aiProvider)}` : ''}</span>` : ''}
          <span class="badge">${res.score}%</span>
        </span>
      </div>
      <div class="subtle" style="font-size:0.78rem">Enfoque: <strong>${escapeHtml(formatErrorTag(res.errorTag))}</strong></div>

      <div class="diff-line ${isRtl && /[\u0600-\u06FF]/.test(res.corrected) ? 'rtl-diff' : ''}">
        ${diffHtml}
      </div>

      ${res.correctedArabic ? renderArabicText(state, res.correctedArabic, ex.lang) : `<div class="subtle"><strong>Referencia:</strong> ${escapeHtml(res.corrected)}</div>`}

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
