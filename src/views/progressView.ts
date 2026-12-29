import type { AppState } from '../types';
import { LANGUAGE_PACKS } from '../languages';
import { getRulesForLang } from '../data';
import { formatErrorTag } from '../data/errorLabels';
import { getWeakSpots } from '../core/fsrsEngine';
import { computeLanguageProgress } from '../core/progress';
import { icons } from '../core/icons';
import { escapeHtml, renderArabicText, renderLangStrip, renderStageBar } from './helpers';

export function renderProgressView(state: AppState): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];
  const stats = computeLanguageProgress(state, lang);
  const rules = getRulesForLang(state, lang);
  const weak = getWeakSpots(state, lang, 8);
  const recent = state.attempts
    .filter((a) => a.lang === lang)
    .slice(-8)
    .reverse();

  return `
    <section class="view-enter">
      ${renderLangStrip(state)}
      <div class="section-head">
        <div>
          <h1>Tu progreso</h1>
          <p class="subtle" style="margin:2px 0 0">
            ${escapeHtml(pack.name)} · Precisión media: <strong>${stats.averageScorePercent !== null ? `${stats.averageScorePercent}%` : '—'}</strong> · Racha: <strong>${stats.streakDays} d</strong>
          </p>
        </div>
      </div>

      <div class="surface-card" style="margin-bottom:14px">
        <div class="section-head" style="margin-bottom:10px">
          <h2>Dominio en 4 etapas</h2>
          <span class="badge badge-level">${stats.overallPct}% ponderado</span>
        </div>
        ${renderStageBar(stats.stageCounts, stats.totalRules, true)}
      </div>

      <div class="surface-card" style="margin-bottom:14px">
        <h2 style="margin-bottom:10px">Previsión de repasos FSRS</h2>
        <div class="forecast-grid">
          <div class="forecast-box">
            <div class="forecast-val" style="color:var(--warn)">${stats.reviewForecast.dueToday}</div>
            <div class="forecast-lbl">Para hoy</div>
          </div>
          <div class="forecast-box">
            <div class="forecast-val" style="color:var(--stage-consolidating)">${stats.reviewForecast.dueThisWeek}</div>
            <div class="forecast-lbl">Próx. 7 días</div>
          </div>
          <div class="forecast-box">
            <div class="forecast-val" style="color:var(--ok)">${stats.reviewForecast.dueLater}</div>
            <div class="forecast-lbl">Más adelante</div>
          </div>
        </div>
      </div>

      <div class="surface-card" style="margin-bottom:14px">
        <h2 style="margin-bottom:12px">Avance por nivel CEFR</h2>
        <div class="level-bar-list">
          ${stats.levels
            .map(
              (l) => `
              <div>
                <div class="level-bar-head">
                  <span>Nivel ${l.level}</span>
                  <span class="subtle" style="font-variant-numeric:tabular-nums">${l.masteredCount} dom. · ${l.consolidatingCount} cons. · ${l.learningCount} apr. / ${l.total}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${l.weightedPct}%"></div>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>

      <div class="section-head" style="margin-top:18px">
        <h2>Puntos débiles</h2>
      </div>
      ${
        !weak.length
          ? `
        <div class="surface-card empty-state" style="margin-bottom:14px">
          <p style="margin:0">Sin errores recurrentes en ${escapeHtml(pack.name)}. ¡Buen ritmo!</p>
        </div>
      `
          : `
        <div class="rule-list" style="margin-bottom:16px">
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
                    <span class="subtle">${escapeHtml(formatErrorTag(p.lastErrorTag ?? rule.errorTag))}</span>
                  </div>
                  ${
                    rule.exampleArabic
                      ? renderArabicText(state, rule.exampleArabic, lang)
                      : `<p class="subtle" style="margin:2px 0 0">Ej.: <strong>${escapeHtml(rule.exampleTarget)}</strong></p>`
                  }
                  <div class="btn-row" style="margin-top:4px">
                    <button class="btn btn-secondary btn-sm" data-action="open-lesson" data-rule="${rule.id}">Ver lección</button>
                    <button class="btn btn-primary btn-sm" data-action="practice-rule" data-rule="${rule.id}">${icons.play(13)}<span>Reforzar</span></button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      }

      ${
        recent.length
          ? `
        <div class="surface-card">
          <h2 style="margin-bottom:8px">Actividad reciente</h2>
          ${recent
            .map((a) => {
              const rule = rules.find((r) => r.id === a.ruleId);
              const badgeCls = a.status === 'correct' ? 'badge-ok' : a.status === 'partial' ? 'badge-warn' : 'badge-err';
              const label = a.status === 'correct' ? 'Correcto' : a.status === 'partial' ? 'Casi' : 'Repasar';
              return `
                <div class="attempt-row">
                  <div style="min-width:0">
                    <strong style="display:block;font-size:0.86rem">${escapeHtml(rule?.titleEs ?? a.ruleId)}</strong>
                    <span class="subtle" style="font-size:0.76rem">${escapeHtml(formatErrorTag(a.errorTag))}</span>
                  </div>
                  <span class="badge ${badgeCls}">${label}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      `
          : ''
      }
    </section>
  `;
}
