import type { User } from '@supabase/supabase-js';
import type { AppState } from '../types';
import { LANGUAGE_PACKS } from '../languages';
import { isCloudConfigured } from '../core/cloudSync';
import { icons } from '../core/icons';
import { escapeHtml, renderLangStrip } from './helpers';

function renderCloudCard(cloudUser: User | null, syncBusy: boolean): string {
  if (!isCloudConfigured()) {
    return `
      <div class="surface-card" style="margin-bottom:14px">
        <div class="rule-item-head">
          <h2>Sincronización en la nube</h2>
          <span class="badge">${icons.cloudOff(13)}<span>Local</span></span>
        </div>
        <p class="subtle" style="margin:6px 0 0">
          Modo <strong>local-first (IndexedDB)</strong>. Añade <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> para sincronizar celular ↔ laptop.
        </p>
      </div>
    `;
  }
  if (cloudUser) {
    return `
      <div class="surface-card" style="margin-bottom:14px">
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
    <div class="surface-card" style="margin-bottom:14px">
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

export function renderSettingsView(
  state: AppState,
  cloudUser: User | null,
  syncBusy: boolean
): string {
  const lang = state.activeLang;
  const pack = LANGUAGE_PACKS[lang];
  const profile = state.profiles[lang];

  return `
    <section class="view-enter">
      ${renderLangStrip(state)}
      <div class="section-head">
        <div>
          <h1>Ajustes</h1>
          <p class="subtle" style="margin:2px 0 0">Preferencias de ${escapeHtml(pack.name)}, guía y respaldo</p>
        </div>
        <button class="btn btn-primary btn-sm" data-action="open-custom-modal">${icons.plus(15)}<span>Regla propia</span></button>
      </div>

      ${renderCloudCard(cloudUser, syncBusy)}

      <div class="surface-card" style="margin-bottom:14px">
        <h2 style="margin-bottom:8px">Estudio (${escapeHtml(pack.shortLabel)})</h2>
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
            <strong>Velocidad de audio</strong>
            <div class="subtle">Actual: ${profile.scriptPrefs.speechRate.toFixed(2)}×</div>
          </div>
          <select id="speech-rate-select" style="padding:6px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg)">
            <option value="0.75" ${profile.scriptPrefs.speechRate === 0.75 ? 'selected' : ''}>0.75× Lento</option>
            <option value="0.85" ${profile.scriptPrefs.speechRate === 0.85 ? 'selected' : ''}>0.85× Claro</option>
            <option value="0.95" ${profile.scriptPrefs.speechRate === 0.95 ? 'selected' : ''}>0.95× Normal</option>
            <option value="1.05" ${profile.scriptPrefs.speechRate === 1.05 ? 'selected' : ''}>1.05× Fluido</option>
          </select>
        </div>
        <div class="toggle-row">
          <div>
            <strong>Evaluación de nivel</strong>
            <div class="subtle">${profile.estimatedLevel ? `Estimado actual: ${profile.estimatedLevel}` : 'Aún no realizada'}</div>
          </div>
          <button class="btn btn-secondary btn-sm" data-action="start-diagnostic">Evaluar</button>
        </div>
        <div class="toggle-row">
          <div>
            <strong>Guía rápida de uso</strong>
            <div class="subtle">Explicación de FSRS, modos y atajos móviles.</div>
          </div>
          <button class="btn btn-secondary btn-sm" data-action="open-onboarding">${icons.help(14)}<span>Ver guía</span></button>
        </div>
        <div class="toggle-row">
          <div>
            <strong>Respaldo JSON</strong>
            <div class="subtle">Exporta o importa tus repasos manualmente.</div>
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
    </section>
  `;
}

export function renderCustomModal(state: AppState): string {
  const pack = LANGUAGE_PACKS[state.activeLang];
  return `
    <div class="modal-backdrop" data-action="close-modal-backdrop">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Agregar regla propia">
        <div class="section-head">
          <h2>Agregar regla propia (${escapeHtml(pack.shortLabel)})</h2>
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
