# Parte 3 — Controladores y Vista de Sesión (`src/core/`, `src/views/`)

## Propósito y alcance
Dividir `src/main.ts` (`651` lín.) y `src/views/sessionView.ts` (`380` lín.) en módulos con responsabilidad única bajo el límite de 300 líneas.

## Archivos y contratos
- `src/core/appContext.ts` — `AppContext`, `createContext`, `showToast`, `applyTheme`, `persistContext`, `recordDailyActivity`, `shuffle`.
- `src/core/sessionController.ts` — `initSession`, `prepareCurrentItem`, `getCurrentUserAnswer`, `evaluateCurrent`, `handleRateAndNext`.
- `src/core/domBindings.ts` — `bindDynamicInputs`, `handleDelegatedClick`.
- `src/main.ts` — Arranque PWA, sync inicial Supabase, shell de navegación y montaje de vistas.
- `src/views/sessionFeedback.ts` — `renderFeedbackSheet` (diff, etiqueta de error legible y botones FSRS).
- `src/views/sessionView.ts` — Render del reto activo (5 modos incluyendo `cloze_dialogue`) y cierre de sesión.
