# Parte 5 — Evaluador semántico Nivel 2 (OpenCode Console / Zen + fallback)

## Objetivo
Conectar el endpoint serverless [`api/evaluate.ts`](../../api/evaluate.ts) al flujo de práctica de Qalam usando la API compatible con OpenAI de **OpenCode Console / Zen** como opción principal gratuita (`OPENCODE_API_KEY`), con respaldo opcional a **Google Gemini** (`GEMINI_API_KEY`) y degradación silenciosa al evaluador determinista Nivel 1.

## Archivos de esta parte
- [`api/evaluate.ts`](../../api/evaluate.ts) — Función serverless en Vercel: valida JSON estricto, aplica timeout de `5500ms`, detecta `403 FreeTierError` en modelos gratuitos de OpenCode y degrada sin romper la sesión.
- [`src/core/aiEvaluator.ts`](../../src/core/aiEvaluator.ts) — Cliente ligero (`shouldInvokeLevel2` y `requestSemanticEval`) que solo consulta la IA en respuestas abiertas plausibles (`production` / `transform` con `35 <= score < 100`).
- [`src/core/sessionController.ts`](../../src/core/sessionController.ts) — Muestra evaluación Nivel 1 al instante y actualiza con Nivel 2 en segundo plano con guarda contra cambio rápido de pregunta.
- [`src/views/sessionFeedback.ts`](../../src/views/sessionFeedback.ts) — Muestra una insignia discreta (`IA · opencode` / `IA · gemini`) cuando la corrección vino del evaluador semántico.
- [`tests/evaluate.test.ts`](../../tests/evaluate.test.ts) — Pruebas unitarias de parseo JSON, validación de esquema, fallback `503` y gating cliente.

## Variables de entorno (solo servidor / Vercel)
| Variable | Uso | Default |
|---|---|---|
| `OPENCODE_API_KEY` | Clave rotada de OpenCode Console/Zen | *(vacía — degradación Nivel 1)* |
| `OPENCODE_BASE_URL` | Endpoint OpenAI-compatible | `https://opencode.ai/inference/openai/v1/chat/completions` |
| `OPENCODE_MODEL` | Modelo a consultar | `nemotron-3-ultra-free` |
| `GEMINI_API_KEY` | Fallback opcional (AI Studio free tier) | *(vacía)* |
| `EVAL_MODEL` | Modelo Gemini de respaldo | `gemini-2.5-flash` |

## Notas de seguridad
- Ninguna API key de LLM usa prefijo `VITE_*` ni se incluye en el bundle del navegador.
- Los modelos gratuitos de OpenCode pueden devolver `403 FreeTierError` cuando se invocan desde un servidor externo; en ese caso el endpoint devuelve `{ fallback: true }` y la app mantiene la calificación determinista local sin interrumpir el estudio.
