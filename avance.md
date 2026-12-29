# Avance — Qalam Grammar PWA (`qalam-grammar-pwa`)

Última actualización: `2026-12-29`

| # | Subtarea | Estado | Motor asignado | Notas |
| :---: | :--- | :---: | :--- | :--- |
| 1 | Sincronizar reglas/skills desde `antigravity-master` | `[x] Completado` | Antigravity (nube) | Leídas `opencode-orchestrator.md`, `protocolo_skills.md`, `modular-code-parts.md` y `opencode-task-router/SKILL.md`. |
| 2 | Auditoría Qalam v2.0 (validador, Vitest, build, headers HTTP, >300 líneas) | `[x] Completado` | Antigravity | `npm run validate` OK · `23/23` Vitest OK · build `1.43s` OK · Vercel `a76fd86` `success`. |
| 3 | Crear `asignacion.md`, `avance.md` y `cambios.md` | `[x] Completado` | Antigravity (nube) | Fuente única de verdad lista en la raíz del repo. |
| 4 | Dividir `seedsEn.ts`, `seedsPtBR.ts`, `seedsArz.ts` (<300 líneas c/u) | `[ ] Pendiente` | OpenCode CLI (local) | 3 archivos >900 líneas detectados por `modular-code-parts.md`. |
| 5 | Dividir `src/main.ts` (651) y `src/views/sessionView.ts` (380) | `[ ] Pendiente` | Antigravity | Acompañar con `docs/partes/parte-N-*.md`. |
| 6 | Dividir `components.css` (813) y `v2.css` (430) | `[ ] Pendiente` | OpenCode CLI (local) | Extraer por sección (`nav`, `session`, `cards`, `roadmap`, `onboarding`). |
| 7 | Endurecer cabeceras en `vercel.json` (`X-Frame-Options`, `Permissions-Policy`) | `[ ] Pendiente` | OpenCode CLI (local) / Antigravity | Opcional de seguridad rápida. |
| 8 | Integrar evaluador Nivel 2 (`/api/evaluate`) con `GEMINI_API_KEY` | `[ ] Pendiente` | Antigravity | Requiere configurar `GEMINI_API_KEY` en Vercel. |
