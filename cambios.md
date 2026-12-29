# Registro de Cambios — Qalam Grammar PWA (`qalam-grammar-pwa`)

## 2026-12-29 — Auditoría con reglas de `antigravity-master` y trazabilidad
- **Archivos creados:** `asignacion.md`, `avance.md`, `cambios.md`.
- **Fuentes revisadas:** `lascanoguerrerovinicioccg-lgtm/antigravity-master` (`rules/opencode-orchestrator.md`, `rules/protocolo_skills.md`, `rules/modular-code-parts.md`, `skills/opencode-task-router/SKILL.md`).
- **Comandos ejecutados y resultados:**
  - `npm run validate` → `PASSED` (`EN`: 12 reglas / 48 retos · `PT-BR`: 12 / 48 · `ARZ`: 12 / 48 · 36 diálogos · 36 fórmulas).
  - `npm test` → `2 passed (2)`, `23 passed (23)` en `629 ms`.
  - `npx tsc --noEmit && npm run build` → OK (`dist/` en `1.43 s`, JS `421.55 kB` / `111.73 kB` gzip, CSS `72.61 kB` / `30.47 kB` gzip).
  - `curl -sI https://qalam-grammar-pwa.vercel.app/` → `HTTP/2 200`, `HSTS` preload, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
  - `/sw.js` → `HTTP/2 200`, `no-cache, no-store, must-revalidate`, `Service-Worker-Allowed: /`.
  - `/manifest.webmanifest` → `HTTP/2 200`, `application/manifest+json; charset=utf-8`.
  - `gh api .../commits/main/status` → `Vercel: success` (`a76fd86`).
- **Hallazgos pendientes (`modular-code-parts.md` >300 líneas):**
  - `src/data/seedsArz.ts` (`1107` lín.), `src/data/seedsEn.ts` (`965` lín.), `src/data/seedsPtBR.ts` (`932` lín.)
  - `src/styles/components.css` (`813` lín.), `src/styles/v2.css` (`430` lín.)
  - `src/main.ts` (`651` lín.), `src/views/sessionView.ts` (`380` lín.)

## 2026-12-29 — `a76fd86` Qalam v2.0
- Nuevo flujo *Aprende → Practica → Cierre* con mini-lecciones de 30 s, `formulaParts`, `dialogue` (36 mini-diálogos) y modo `cloze_dialogue`.
- Progreso derivado en 4 etapas (`src/core/progress.ts`), racha local, previsión SRS y navegación `Hoy · Ruta · Progreso · Ajustes`.
- Onboarding interactivo (`src/views/onboardingModal.ts`) y validador `scripts/validate-content.mjs`.
- QA visual desktop + móvil `390×844` en vivo: `7/7 PASS`, `0` errores de consola.

## 2026-12-28 — `f5b5ee9` .. `e65b2f2` Qalam v1.1 + Deploy
- PWA Vite + TS + Vanilla CSS + `ts-fsrs` + fuentes `@fontsource` offline + iconos Lucide + Supabase RLS (`supabase/schema.sql`) + auto-deploy Vercel.
- Correcciones de QA: calificación estricta en `error_detective`, `dir="rtl"` + alineación derecha en opciones árabes, mapeo `VITE_SUPABASE_*` en Vercel e insignia superior consistente.
