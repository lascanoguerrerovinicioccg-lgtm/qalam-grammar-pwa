import { icons } from '../core/icons';

export function renderOnboardingModal(step: number): string {
  const slides = [
    {
      icon: icons.sparkle(24),
      title: 'Aprende gramática en contexto, no en frío',
      body: 'Cada unidad de Qalam sigue un ciclo probado en plataformas como Bunpro y Kwiziq:',
      items: [
        { k: '1. Mini-lección (30 s)', d: 'Fórmula visual, contraste con español y mini-diálogo con audio.' },
        { k: '2. Práctica guiada', d: 'Detectar error, armar bloques, diálogo con hueco y producción real.' },
        { k: '3. Repaso inteligente', d: 'Si fallas hoy, esa regla vuelve pronto con una frase diferente.' },
      ],
    },
    {
      icon: icons.barChart(24),
      title: 'Qué significan los 4 botones FSRS',
      body: 'Después de ver la explicación, califica qué tan fácil te resultó recordar el patrón:',
      items: [
        { k: 'Otra vez / Difícil', d: 'Vuelve hoy o muy pronto para fijar la estructura.' },
        { k: 'Bien', d: 'Avanza al intervalo óptimo de memoria (p. ej. 2–4 días).' },
        { k: 'Fácil', d: 'La domina rápido y la empuja semanas adelante.' },
      ],
    },
    {
      icon: icons.compass(24),
      title: 'Progreso real y atajos móviles',
      body: 'Tu progreso se divide en 4 etapas: Sin empezar → Aprendiendo → Consolidando → Dominada.',
      items: [
        { k: 'Botón ? Ver regla', d: 'Úsalo dentro de cualquier reto si te bloqueas.' },
        { k: 'Árabe egipcio (ARZ)', d: 'Alterna vocales (harakat) y transliteración latina, o responde en letras latinas.' },
        { k: 'Celular + Laptop', d: 'Instala la app («Agregar a pantalla de inicio») y activa Supabase en Ajustes.' },
      ],
    },
  ];
  const cur = slides[Math.max(0, Math.min(slides.length - 1, step))];
  const isLast = step >= slides.length - 1;

  return `
    <div class="modal-backdrop" data-action="close-onboarding-backdrop">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Guía rápida de Qalam">
        <div class="section-head" style="margin-bottom:8px">
          <span class="badge badge-level">Guía rápida ${step + 1}/${slides.length}</span>
          <button class="icon-btn" data-action="close-onboarding" aria-label="Cerrar guía">${icons.close(18)}</button>
        </div>
        <div class="onboard-steps">
          <div class="onboard-hero-icon">${cur.icon}</div>
          <h2 style="font-size:1.3rem">${cur.title}</h2>
          <p class="muted" style="margin:0;font-size:0.94rem">${cur.body}</p>
          <div class="onboard-mini-list">
            ${cur.items
              .map(
                (i) => `
                <div class="onboard-mini-item">
                  <div>
                    <strong style="display:block;font-size:0.9rem">${i.k}</strong>
                    <span class="subtle">${i.d}</span>
                  </div>
                </div>
              `
              )
              .join('')}
          </div>
          <div class="onboard-dots">
            ${slides.map((_, idx) => `<span class="onboard-dot ${idx === step ? 'active' : ''}"></span>`).join('')}
          </div>
          <div class="btn-row">
            ${step > 0 ? `<button class="btn btn-secondary" data-action="onboard-prev">Atrás</button>` : `<button class="btn btn-ghost" data-action="close-onboarding">Saltar</button>`}
            <button class="btn btn-primary" id="btn-onboard-next" data-action="${isLast ? 'close-onboarding' : 'onboard-next'}">
              ${isLast ? '¡Empezar a practicar!' : 'Siguiente →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}
