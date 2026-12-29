import type { AppState } from '../types';
import { LANGUAGE_PACKS } from '../languages';
import { classifyMastery, computeLanguageProgress } from '../core/progress';
import { icons } from '../core/icons';
import {
  escapeHtml,
  renderLangStrip,
  renderStageBadge,
  renderStageBar,
} from './helpers';

export function renderPathView(state: AppState): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];
  const stats = computeLanguageProgress(state, lang);

  return `
    <section class="view-enter">
      ${renderLangStrip(state)}
      <div class="section-head">
        <div>
          <h1>Ruta de aprendizaje</h1>
          <p class="subtle" style="margin:2px 0 0">${escapeHtml(pack.name)} · ${stats.overallPct}% de avance global (${stats.totalRules} reglas)</p>
        </div>
        <button class="btn btn-secondary btn-sm" data-action="open-custom-modal">${icons.plus(15)}<span>Regla propia</span></button>
      </div>

      <div class="surface-card" style="margin-bottom:16px">
        ${renderStageBar(stats.stageCounts, stats.totalRules, true)}
      </div>

      <div class="unit-stack">
        ${stats.units
          .map((u) => {
            return `
              <article class="unit-card ${u.isRecommended ? 'recommended' : ''}">
                <div class="unit-head">
                  <div style="min-width:0">
                    <div class="pill-btn-row" style="margin-bottom:4px">
                      <span class="badge badge-level">${u.unit.level}</span>
                      ${u.isRecommended ? `<span class="badge badge-ok">Siguiente paso</span>` : ''}
                      ${u.needsReview > 0 ? `<span class="badge badge-warn">${u.needsReview} por repasar</span>` : ''}
                    </div>
                    <h2>${escapeHtml(u.unit.titleEs)}</h2>
                    <p class="subtle" style="margin:3px 0 0">${escapeHtml(u.unit.goalEs)}</p>
                  </div>
                  <strong style="font-size:0.95rem;font-variant-numeric:tabular-nums;color:var(--primary)">${u.weightedPct}%</strong>
                </div>

                <div class="unit-progress-line">
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${u.weightedPct}%"></div>
                  </div>
                  <span class="subtle" style="white-space:nowrap">${u.mastered}/${u.rules.length} dom.</span>
                </div>

                <div class="unit-rule-list">
                  ${u.rules
                    .map((r) => {
                      const stage = classifyMastery(state.progress[r.id]);
                      return `
                        <button class="unit-rule-row" data-action="open-lesson" data-rule="${r.id}">
                          <div class="unit-rule-left">
                            <span class="stage-dot ${stage}"></span>
                            <div style="min-width:0">
                              <div class="unit-rule-title">${escapeHtml(r.titleEs)} ${r.isCustom ? '<span class="badge">Propia</span>' : ''}</div>
                              <div class="subtle" style="font-size:0.78rem">${escapeHtml(r.pattern)}</div>
                            </div>
                          </div>
                          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                            ${renderStageBadge(stage)}
                            ${icons.chevronRight(15)}
                          </div>
                        </button>
                      `;
                    })
                    .join('')}
                </div>

                <div class="btn-row">
                  <button class="btn ${u.isRecommended ? 'btn-primary' : 'btn-secondary'} btn-sm" data-action="practice-unit" data-unit="${u.unit.id}">
                    ${icons.play(14)}<span>Practicar unidad completa</span>
                  </button>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}
