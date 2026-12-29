# AGENTS.md — Qalam Grammar PWA (`qalam-grammar-pwa`)

Reglas obligatorias para **cualquier agente** (Antigravity local, Antigravity en nube u **OpenCode CLI** en terminal).

## Arquitectura y stack
- **Frontend:** Vite + TypeScript estricto + **Vanilla CSS** (NO instalar ni usar TailwindCSS).
- **Motor SRS:** `ts-fsrs` (`src/core/fsrsEngine.ts`) + progreso derivado (`src/core/progress.ts`).
- **Persistencia:** Local-first (`IndexedDB` + fallback `localStorage`) + sync opcional Supabase (`src/core/cloudSync.ts`, tabla `qalam_user_state` con RLS).
- **Fuentes offline:** `@fontsource/plus-jakarta-sans` y `@fontsource/noto-sans-arabic` (NO volver a enlazar Google Fonts CDN).
- **Iconos:** `lucide` vía `src/core/icons.ts` (evitar emojis crudos en botones/navegación).
- **Despliegue:** GitHub `main` → auto-deploy en Vercel (`https://qalam-grammar-pwa.vercel.app`).

## Reglas lingüísticas estrictas
- **`en` (Inglés):** contrastes explícitos desde hablante de español (`L1 = es`). Aceptar contracciones equivalentes.
- **`pt-BR` (Portugués Brasileño):** exclusivamente **PT-BR natural** (gerundio `estou estudando`, `você`, `a gente`, `ir para/pra`). **NUNCA** mezclar portugués europeo (`estou a estudar`).
- **`arz` (Árabe Egipcio / Masry):** exclusivamente dialecto cotidiano de El Cairo (`بـ`, `حـ/هـ`, `مِش`, `ما...ش`, `عايز`, `ده/دي`). **NUNCA** mezclar árabe estándar (MSA). Toda cadena árabe debe incluir `vocalized`, `plain` y `translit`, usando `dir="rtl"` y `unicode-bidi: isolate`.

## Convenciones de contenido (`src/data/`)
- Toda regla debe pertenecer a una unidad (`unitId`), incluir `formulaParts`, `dialogue` (2–3 turnos con traducción `es`) y `>= 4` ejercicios variados.
- Los ejercicios `error_detective` califican de forma **estricta** (`incorrect`, `0%`, rating `1`) si se elige un distractor erróneo.
- Siempre validar con `node scripts/validate-content.mjs` después de editar semillas.

## Verificación antes de commit / push
```bash
node scripts/validate-content.mjs
npm test
npx tsc --noEmit && npm run build
```

## Seguridad
- **NUNCA** escribir claves, tokens ni `.env*` reales en código, logs o commits.
- Cualquier clave de LLM (`GEMINI_API_KEY`) solo se lee en `api/evaluate.ts` (servidor Vercel).

## Enrutamiento híbrido (Local con OpenCode vs Motor Principal)
- Coloca tu skill local `Enrutador de Tareas` en `.agents/skills/opencode-router/SKILL.md` para que funcione igual en local y en nube.
- **Tareas simples recomendadas para `opencode run`:** generar bloques JSON/TS de ejercicios siguiendo el esquema exacto, añadir tests en `tests/`, limpiar archivos huérfanos o redactar etiquetas legibles en `src/data/errorLabels.ts`.
- **Tareas del motor principal:** arquitectura de vistas/estado, migraciones retrocompatibles con Supabase, CSS/UX y QA lingüístico/visual final.
