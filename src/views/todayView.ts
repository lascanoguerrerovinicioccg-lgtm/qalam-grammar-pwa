import type { AppState } from '../types';
import { LANGUAGE_PACKS } from '../languages';
import { getDiagnosticExercises } from '../data';
import { computeLanguageProgress } from '../core/progress';
import { icons } from '../core/icons';
import { escapeHtml, renderLangStrip, renderStageBar } from './helpers';

function renderMasteryRing(pct: number): string {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 27;
  const c = 2 * Math.PI * r;
  const dash = c - (clamped / 100) * c;
  return `
    <div class="ring-wrap" aria-label="${clamped}% de avance global">
      <svg width="68" height="68" viewBox="0 0 68 68" style="transform:rotate(-90deg)">
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="var(--bg-subtle)" stroke-width="6" />
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="var(--primary)" stroke-width="6" stroke-linecap="round"
          stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${dash.toFixed(1)}" />
      </svg>
      <div class="ring-label">${clamped}%<small>avance</small></div>
    </div>
  `;
}

export function renderTodayView(state: AppState): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];
  const profile = state.profiles[lang];
  const stats = computeLanguageProgress(state, lang);
  const due = stats.reviewForecast.dueToday;
  const nextRule = stats.nextRecommendedRule;
  const nextUnit = stats.nextRecommendedUnit;

  return `
    <section class="view-enter">
      ${renderLangStrip(state)}

      ${
        !profile.diagnosticDone
          ? `
        <div class="diagnostic-banner">
          <div>
            <strong>¿No sabes por dónde empezar en ${escapeHtml(pack.name)}?</strong>
            <p>Haz la evaluación rápida (${getDiagnosticExercises(state, lang).length} retos) para estimar tu nivel y que la Ruta priorice exactamente tus puntos débiles.</p>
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
            <span class="hero-kicker">${escapeHtml(pack.nativeName)} · ${profile.estimatedLevel ? `Nivel ${profile.estimatedLevel}` : escapeHtml(pack.badgeDesc)}</span>
            <h1 style="margin-top:6px">${
              due > 0
                ? `${due} ${due === 1 ? 'repaso listo' : 'repasos listos'} hoy`
                : nextRule
                ? `Continúa con ${escapeHtml(nextRule.level)}`
                : 'Al día en este idioma'
            }</h1>
          </div>
          ${renderMasteryRing(stats.overallPct)}
        </div>

        ${renderStageBar(stats.stageCounts, stats.totalRules, false)}

        ${
          nextRule
            ? `
          <div class="next-step-strip">
            <div style="min-width:0">
              <strong>${escapeHtml(nextRule.titleEs)}</strong>
              <span>${nextUnit ? `${escapeHtml(nextUnit.level)} · ${escapeHtml(nextUnit.titleEs)}` : nextRule.level}</span>
            </div>
            <button class="btn btn-secondary btn-sm" data-action="open-lesson" data-rule="${nextRule.id}">
              Ver lección
            </button>
          </div>
        `
            : ''
        }

        <div class="btn-row">
          <button class="btn btn-primary" id="btn-start-session" data-action="start-session">
            ${icons.play(16)}<span>${due > 0 ? `Empezar repaso (${Math.min(8, Math.max(5, due + 2))} retos)` : 'Practicar sesión (8 retos)'}</span>
          </button>
          <button class="btn btn-secondary" data-action="goto" data-view="path">
            ${icons.map(15)}<span>Ver Ruta</span>
          </button>
        </div>

        <div class="metrics-row">
          <div>
            <div class="metric-val" style="display:flex;align-items:center;gap:4px">${icons.flame(17)}${stats.streakDays}</div>
            <div class="metric-lbl">días de racha</div>
          </div>
          <div>
            <div class="metric-val">${stats.reviewForecast.dueThisWeek}</div>
            <div class="metric-lbl">próx. 7 días</div>
          </div>
          <div>
            <div class="metric-val">${stats.stageCounts.mastered}/${stats.totalRules}</div>
            <div class="metric-lbl">dominadas</div>
          </div>
        </div>
      </div>

      <div class="rule-item">
        <div class="rule-item-head">
          <h3>¿Cómo aprovechar mejor Qalam?</h3>
          <button class="btn btn-ghost btn-sm" data-action="open-onboarding">${icons.help(14)}<span>Guía</span></button>
        </div>
        <p class="subtle" style="margin:0">
          Abre primero la <strong>mini-lección</strong> en cada tema nuevo (fórmula + diálogo con audio) y luego practica. Tu avance sube desde el primer acierto: <em>Aprendiendo → Consolidando → Dominada</em>.
        </p>
      </div>
    </section>
  `;
}
