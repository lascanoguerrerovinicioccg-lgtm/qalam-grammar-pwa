# Asignación de Tareas — Qalam Grammar PWA (`qalam-grammar-pwa`)

**Objetivo general:** Mantener Qalam v2.0 alineado con las reglas globales de `antigravity-master` (`opencode-orchestrator.md`, `modular-code-parts.md`, `protocolo_skills.md`) y preparar el siguiente ciclo de mejora modular.

> **Entorno actual:** Nube (Remote Agents, sin binario `opencode` local) → todas las subtareas ejecutadas en esta sesión se resuelven con el motor principal de Antigravity manteniendo la misma división modular. En tu laptop local (con `opencode` instalado), las subtareas **Simples** se delegan con `opencode run "..."`.

| # | Subtarea | Clasificación | Motor | Justificación breve |
| :---: | :--- | :--- | :--- | :--- |
| 1 | Sincronizar reglas/skills desde `antigravity-master` | Simple | Antigravity (nube) | Lectura de `rules/` y `opencode-task-router/SKILL.md` vía `gh api`. |
| 2 | Auditar estado actual de Qalam v2.0 (build, tests, validador, cabeceras HTTP y límite de 300 líneas) | Compleja | Antigravity | Revisión transversal multi-archivo + producción Vercel. |
| 3 | Inicializar trazabilidad persistente (`asignacion.md`, `avance.md`, `cambios.md`) | Simple | OpenCode CLI (local) / Antigravity (nube) | Documentación Markdown acotada. |
| 4 | Dividir `src/data/seeds*.ts` (>900 líneas) por unidad en `src/data/<lang>/u*.ts` (<300 líneas c/u) + `docs/partes/` | Simple (repetitiva) | **OpenCode CLI (local)** | Separación mecánica siguiendo esquema fijo y validada por `npm run validate`. |
| 5 | Dividir `src/main.ts` (651 líneas) y `src/views/sessionView.ts` (380 líneas) en módulos <300 líneas | Compleja | **Antigravity** | Refactorización de estado, eventos y contratos entre vistas. |
| 6 | Dividir `src/styles/components.css` (813 líneas) y `src/styles/v2.css` (430 líneas) por dominio | Simple | **OpenCode CLI (local)** | Extracción limpia de bloques CSS sin alterar selectores ni cascade. |
| 7 | Endurecer cabeceras en `vercel.json` (`X-Frame-Options: DENY`, `Permissions-Policy`) | Simple | **OpenCode CLI (local)** / Antigravity | Edición localizada en 1 archivo de configuración. |
| 8 | Conectar `/api/evaluate` en producción (Nivel 2 semántico con OpenCode Console/Zen + fallback opcional Gemini) | Compleja | **Antigravity** | Integración backend/frontend segura con degradación elegante a Nivel 1. |
