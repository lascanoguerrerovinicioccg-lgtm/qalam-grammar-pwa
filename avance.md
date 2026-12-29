# Avance — Qalam Grammar PWA (`qalam-grammar-pwa`)

Última actualización: `2026-12-29`

| # | Subtarea | Estado | Motor asignado | Notas |
| :---: | :--- | :---: | :--- | :--- |
| 1 | Sincronizar reglas/skills desde `antigravity-master` | `[x] Completado` | Antigravity (nube) | Leídas `opencode-orchestrator.md`, `protocolo_skills.md`, `modular-code-parts.md` y `opencode-task-router/SKILL.md`. |
| 2 | Auditoría Qalam v2.0 (validador, Vitest, build, headers HTTP, >300 líneas) | `[x] Completado` | Antigravity | Todo en verde; detectados 7 archivos >300 lín. |
| 3 | Crear `asignacion.md`, `avance.md` y `cambios.md` | `[x] Completado` | Antigravity (nube) | Fuente única de verdad en la raíz del repo. |
| 4 | Dividir `seedsEn.ts`, `seedsPtBR.ts`, `seedsArz.ts` (<300 líneas c/u) | `[x] Completado` | Antigravity (nube) | Separados en `src/data/{en,ptBR,arz}/u1..u4.ts` (`229`–`277` lín.) + `docs/partes/parte-1-*.md`. |
| 5 | Dividir `src/main.ts` y `src/views/sessionView.ts` (<300 líneas c/u) | `[x] Completado` | Antigravity (nube) | Extraídos `appContext`, `sessionController`, `domBindings`, `inputBindings` y `sessionFeedback` + `docs/partes/parte-3-*.md`. |
| 6 | Dividir `components.css` y `v2.css` (<300 líneas c/u) | `[x] Completado` | Antigravity (nube) | Extraídos en 6 módulos CSS (`101`–`280` lín.) + `docs/partes/parte-2-*.md`. |
| 7 | Endurecer cabeceras en `vercel.json` (`X-Frame-Options`, `Permissions-Policy`) | `[x] Completado` | Antigravity (nube) | `DENY` + `camera=(), geolocation=(), microphone=(self)` + `docs/partes/parte-4-*.md`. |
| 8 | Integrar evaluador Nivel 2 (`/api/evaluate`) con OpenCode Console/Zen + fallback Gemini | `[x] Desplegado (limitado por plan gratuito OpenCode)` | Antigravity | `OPENCODE_API_KEY` rotada cargada en Vercel (`HTTP 201`). Prueba directa confirmó bloqueo de modelos gratuitos (`400 unavailable` / `429 FreeUsageLimitError`); la app degrada limpiamente a Nivel 1. Recomendado agregar `GEMINI_API_KEY` gratuita de AI Studio como respaldo. |
