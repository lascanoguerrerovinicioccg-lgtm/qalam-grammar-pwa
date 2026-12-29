import type { AppState, ArabicText, DialogueLine, LangCode, MasteryStage } from '../types';
import { LANGUAGE_PACKS, LANG_ORDER } from '../languages';
import { stripArabicDiacritics } from '../languages/arz';
import { STAGE_LABELS } from '../core/progress';
import { icons } from '../core/icons';

export const PILL_NAMES: Record<LangCode, string> = {
  en: 'Inglés',
  'pt-BR': 'Portugués',
  arz: 'Egipcio',
};

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function displayScript(state: AppState, text: string, lang: LangCode): string {
  if (lang === 'arz' && !state.profiles.arz.scriptPrefs.showHarakat) {
    return stripArabicDiacritics(text);
  }
  return text;
}

export function renderArabicText(
  state: AppState,
  ar: ArabicText,
  lang: LangCode,
  className = ''
): string {
  const prefs = state.profiles[lang].scriptPrefs;
  const main = prefs.showHarakat ? ar.vocalized : ar.plain;
  return `
    <div class="arabic-stack ${className}">
      <span class="rtl-text" dir="rtl">${escapeHtml(main)}</span>
      ${
        prefs.showTransliteration && ar.translit
          ? `<span class="translit-line">${escapeHtml(ar.translit)}</span>`
          : ''
      }
    </div>
  `;
}

export function renderLangStrip(state: AppState): string {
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

export function renderStageBar(
  counts: Record<MasteryStage, number>,
  total: number,
  showLegend = true
): string {
  const safe = Math.max(1, total);
  const pct = (n: number) => ((n / safe) * 100).toFixed(2);
  return `
    <div>
      <div class="stage-bar" role="img" aria-label="${counts.mastered} dominadas, ${counts.consolidating} consolidando, ${counts.learning} aprendiendo, ${counts.new} sin empezar">
        ${counts.mastered ? `<div class="seg-mastered" style="width:${pct(counts.mastered)}%"></div>` : ''}
        ${counts.consolidating ? `<div class="seg-consolidating" style="width:${pct(counts.consolidating)}%"></div>` : ''}
        ${counts.learning ? `<div class="seg-learning" style="width:${pct(counts.learning)}%"></div>` : ''}
        ${counts.new ? `<div class="seg-new" style="width:${pct(counts.new)}%"></div>` : ''}
      </div>
      ${
        showLegend
          ? `
        <div class="stage-legend">
          <span class="stage-legend-item"><span class="stage-dot mastered"></span>${counts.mastered} dominadas</span>
          <span class="stage-legend-item"><span class="stage-dot consolidating"></span>${counts.consolidating} consolidando</span>
          <span class="stage-legend-item"><span class="stage-dot learning"></span>${counts.learning} aprendiendo</span>
          <span class="stage-legend-item"><span class="stage-dot new"></span>${counts.new} nuevas</span>
        </div>
      `
          : ''
      }
    </div>
  `;
}

export function renderStageBadge(stage: MasteryStage): string {
  return `<span class="stage-pill ${stage}"><span class="stage-dot ${stage}"></span>${STAGE_LABELS[stage]}</span>`;
}

export function renderDialogueBlock(
  state: AppState,
  lines: DialogueLine[],
  lang: LangCode,
  allowAudio = true
): string {
  return `
    <div class="dialogue-box">
      ${lines
        .map((line, idx) => {
          const speakText = line.arabic?.plain ?? line.text;
          const isBlank = Boolean(line.isBlank);
          return `
            <div class="dialogue-turn ${idx % 2 === 1 ? 'alt' : ''} ${isBlank ? 'blank' : ''}">
              <div class="dialogue-turn-head">
                <span class="dialogue-speaker">${escapeHtml(line.speaker)}</span>
                ${
                  allowAudio && !isBlank
                    ? `<button class="btn btn-ghost btn-sm" style="min-height:28px;padding:2px 8px" data-action="speak-text" data-text="${escapeHtml(speakText)}" aria-label="Escuchar línea">${icons.volume(14)}</button>`
                    : ''
                }
              </div>
              ${
                line.arabic
                  ? renderArabicText(state, line.arabic, lang)
                  : `<div class="dialogue-text ltr-isolate">${escapeHtml(displayScript(state, line.text, lang))}</div>`
              }
              <div class="dialogue-es">${escapeHtml(line.es)}</div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}
