# Plan de Acción — Qalam v2.0 (Pedagogía, UX, Progreso y Contenido)

> **Estado:** Borrador para aprobación **antes de tocar código**.  
> **Diagnóstico base:** Auditoría directa del repo actual (`qalam-grammar-pwa` en `e65b2f2`) + benchmark de plataformas robustas y repositorios open-source verificados en GitHub.

---

## 1. Auditoría honesta: ¿qué falla hoy en Qalam v1.1?

| Problema detectado | Evidencia real en el código actual | Impacto en tu aprendizaje |
| :--- | :--- | :--- |
| **Lecciones demasiado cortas y escasas** | `EN`: **8 reglas / 16 retos** · `PT-BR`: **8 reglas / 14 retos** · `ARZ`: **8 reglas / 10 retos** (`0` ejercicios de `transform`, solo `2` de `production`). | En 2 sesiones se acaban los retos nuevos y se repite demasiado pronto la misma frase. |
| **«Quiz en frío» sin enseñar primero** | Al pulsar *Empezar repaso* saltas directo a responder, sin mini-lección ni ejemplos contextuales previos. | Sirve para evaluar lo que ya sabes, **no** para asimilar gramática nueva o matices difíciles. |
| **Avance confuso o invisible** | Solo se cuenta `dominadas` cuando `stability >= 7 && state === 2`. Puedes practicar 20 veces y ver **`0% meta`**. No hay barras por nivel CEFR ni previsión SRS. | No queda claro cuánto avanzaste, qué te falta para subir de nivel ni cuánto toca repasar esta semana. |
| **Cero explicación de uso / onboarding** | No hay guía inicial, ni ayuda `?` sobre los botones FSRS (`Otra vez / Difícil / Bien / Fácil`), ni explicación de modos o toggle de vocales árabes. | Fricción y dudas la primera vez que abres la app en celular o laptop. |
| **Interfaz correcta, pero poco cálida y plana** | Navegación `Hoy / Práctica / Débiles / Biblioteca` sin **Ruta visual (`A1 → B2`)**, sin cierre de lección detallado y con tarjeta técnica de Supabase en Biblioteca. | Se siente más como herramienta de pruebas que como tu cuaderno personal de idiomas. |
| **Frases aisladas sin contexto real** | No hay mini-diálogos ni lectura breve donde veas la regla funcionando en conversación. | Dificulta transferir la gramática al hablar o escuchar de verdad. |

---

## 2. Benchmark: qué emular de las mejores plataformas y repositorios

| Referencia / Repo verificado | Qué hace sobresaliente | Qué adoptamos en Qalam v2.0 |
| :--- | :--- | :--- |
| **Bunpro** (estándar en SRS de gramática) | Ciclo **Aprender → Repasar → Maestría**, múltiples ejemplos rotativos, pista de matiz antes de ver la respuesta, *Reading Review* y opción **«Ya domino esto»**. | Botón **`? Ver regla`** dentro de cada ejercicio, múltiples frases por regla, modo *Contexto/Lectura* y botón *Marcar como conocida*. |
| **Kwiziq** (estándar en gramática CEFR) | **Brainmap** de progreso por tema y nivel (`A1..B2`), micro-lecciones cortas antes del quiz y recomendación exacta del siguiente tema. | Nueva pestaña **`Ruta`** con mapa visual por nivel CEFR y barras de avance (`Sin empezar / Aprendiendo / Consolidando / Dominada`). |
| **`sartaj1995/arabic-tutor`** (TS, 2026-09) | Estructura JSON escalable + `src/lib/progress.ts` con **desglose SRS (new / learning / mastered)**, precisión media, **racha en fecha local** (no UTC) y **forecast (`hoy / esta semana / después`)**. | Adoptamos exactamente ese modelo en `src/core/progress.ts` (calculado sobre los datos ya guardados en IndexedDB/Supabase, sin duplicar estado). |
| **`artcc/freelingo`** (408★, AGPL-3.0, solo referencia) | `specs/grammar-practice.instructions.md`: biblioteca personal separada por idioma, contexto explícito (sin mezclar niveles de plan vs tema), etiquetas legibles de acierto/error y cierre de sesión conectado a práctica posterior. | Snapshots claros por unidad, separación estricta entre **nivel estimado del usuario** y **nivel de la regla**, y resumen histórico por tema. |
| **`InfinityZero3000/LexiLingo`** (52★, MIT, 2026-12) | Currículo etiquetado A1→C2 en unidades/lecciones + evaluación multi-habilidad (gramática/vocab/fluidez). | Organización en **Unidades temáticas** (no una lista suelta de reglas aisladas). |
| **Language Transfer / Clozemaster** | Contraste mental explícito con tu lengua materna (L1 = español) + práctica en contexto (*cloze*). | Modo nuevo **`Cloze en diálogo`**: completar el hueco clave dentro de un mini-diálogo realista de 2–3 turnos. |
| **Recursos de datos ya identificados** | `catvcosta/epbp_datasets` (PT-BR separado de PT-PT) · `camel_tools` `calima-egy-r13` (clonado en `/home/antigravity/reference-repos/camel_tools`). | Validación de ejemplos auténticos en brasileño y egipcio (Cairo *masry*, nunca mezcla con MSA). |

---

## 3. Nuevo enfoque pedagógico y arquitectura UX de Qalam v2.0

### A. Nuevo flujo de lección (`Aprende → Practica → Cierre`)
1. **Mini-lección (30–45 seg, solo al abrir una regla nueva o al pulsar `?`):**
   - Fórmula visual en bloques (ej. `If + pasado` → `would + verbo`).
   - Contraste directo **«Español vs Idioma meta»** (*por qué te equivocas*).
   - **Mini-diálogo de 2–3 turnos** con botón de audio en cada línea.
   - Botón **«Ya la domino»** (la manda a repaso lejano) o **«Practicar esta unidad →»**.
2. **Práctica graduada (5–6 retos por unidad nueva / 8–10 en repaso diario):**
   - Paso 1: `Detectar error` (reconocimiento)
   - Paso 2: `Armar oración` (sintaxis/orden)
   - Paso 3: `Cloze en diálogo` *(modo nuevo)* — completar el hueco en conversación real
   - Paso 4: `Transformar` (cambiar tiempo/negación/sujeto — también añadido en **ARZ**)
   - Paso 5: `Producción libre` (texto o dictado por voz)
   - **Tip extra:** botón **`? Ver regla`** siempre visible (abre hoja inferior sin perder tu avance).
3. **Cierre de sesión gratificante y claro:**
   - Precisión de la sesión, **reglas que subieron de etapa** (ej. *«Aprendiendo → Consolidando»*), racha local y 2 botones claros: **`Siguiente unidad recomendada`** o **`Repasar errores de hoy`**.

### B. Nueva navegación de 4 pestañas (más humana e intuitiva)
1. **`Hoy`** — Saludo breve + **1 tarjeta protagonista con «Tu siguiente paso»** (*Continuar unidad A2*, *Repaso vencido*, o *Evaluación inicial*), racha en fecha local y tira compacta **`Hoy · Semana · Dominadas`**. (La tarjeta técnica de Supabase sale de aquí y pasa a Ajustes).
2. **`Ruta`** — Mapa visual agrupado por **Unidades y niveles (`A1`, `A2`, `B1`, `B2`)** con barras de avance por nivel, nodos de estado (`Sin empezar`, `Aprendiendo`, `Consolidando`, `Dominada`) y etiqueta clara de **«Recomendada»** o **«Reforzar»**.
3. **`Progreso`** — Inspirado en `arabic-tutor`:
   - Gráfico horizontal de las **4 etapas de dominio** (nunca más `0%` invisible tras practicar).
   - **Previsión de repasos** (`Hoy`, `Próximos 7 días`, `Más adelante`).
   - Precisión promedio, historial de las últimas 10 sesiones/intentos y **Puntos débiles** con acceso directo a la mini-lección.
4. **`Ajustes`** *(con botón `?` de Guía de Uso en el header)* — Reabrir guía interactiva, preferencias de escritura (`ARZ` vocales/transliteración, velocidad de audio), **Sincronización en la nube**, respaldo JSON y creación de **Regla propia**.

### C. Modelo de dominio de 4 etapas (reemplaza el `0%` rígido de v1.1)
| Etapa | Regla exacta (compatible con `ts-fsrs` sin migración destructiva) | Color / Estado |
| :--- | :--- | :--- |
| **Sin empezar** | Sin registro en `progress`. | Gris neutro |
| **Aprendiendo** | `attempts >= 1` y (`correctCount < 2` o `errorStreak > 0`). | Ámbar suave |
| **Consolidando** | `correctCount >= 2`, `errorStreak === 0` y `stability < 7`. | Teal claro |
| **Dominada** | `stability >= 7 && state === 2 && errorStreak === 0`. | Verde esmeralda |

> Así, **desde la primera lección** ves avanzar tu barra de progreso real (ej. `25%` de la unidad → `60%` → `100%`), y no se siente estancada.

---

## 4. Plan de Acción por Partes (Fases 1–6)

### Parte 1 — Preparar `opencode` y limpiar el repo *(rápida)*
- Instalar **`opencode-ai`** (`v1.19.6`, o `@opencode/cli` v2) en el entorno terminal si conectas una API key de proveedor (`GEMINI_API_KEY` u otra).
- Crear `AGENTS.md` en la raíz de `polyglot-grammar-pwa` con reglas del proyecto (esquema TypeScript, Vanilla CSS sin Tailwind, PT-BR estricto, Egipcio *masry* real, no tocar secretos).
- Limpiar archivos residuales del starter de Vite (`public/favicon.svg`, `public/icons.svg`, `src/assets/*`).
- **Quién lo hace:**
  - *Yo:* `AGENTS.md`, instalación y configuración no interactiva.
  - **`opencode` (tarea simple):** limpieza de assets huérfanos y validación `ls`/`grep` de referencias rotas.

### Parte 2 — Motor de Progreso v2, Onboarding y Nuevo Esquema de Datos
- Extender `types.ts` (retrocompatible con los datos ya guardados en tu Supabase/IndexedDB!) para soportar:
  - `UnitDefinition` (unidades temáticas por nivel CEFR)
  - `DialogueLine[]` (mini-diálogo contextual en cada regla)
  - Nuevo modo `'cloze_dialogue'`
  - Campo `onboardingDone: boolean` en `AppState`
  - `contrastPairs?: string[]` (reglas que suelen confundirse)
- Crear `src/core/progress.ts` (inspirado en `sartaj1995/arabic-tutor`): cálculo de las **4 etapas**, porcentaje por nivel CEFR, **racha en fecha local**, **forecast SRS (`hoy / semana / después`)**, precisión media y `nextRecommendedUnit`.
- **Quién lo hace:**
  - *Yo:* diseño de tipos, `progress.ts` y compatibilidad de migración con Supabase.
  - **`opencode` (tarea simple):** agregar pruebas unitarias en `tests/progress.test.ts` para todas las etapas, fecha local y forecast.

### Parte 3 — Nueva Interfaz Amigable, Onboarding y Micro-lecciones
- **Guía interactiva de bienvenida (3 tarjetas)** la primera vez (y accesible con botón `?` en cualquier vista): explica el ciclo *Aprende → Practica → Repasa*, los botones FSRS con ejemplos y las ayudas móviles (`vocales árabe`, `dictado`, `audio`).
- Refactor limpio de `src/main.ts` en módulos legibles (`src/views/todayView.ts`, `pathView.ts`, `progressView.ts`, `lessonView.ts`, `sessionView.ts`, `settingsView.ts`, `onboardingModal.ts`) para mantener el código fácil de evolucionar y ahorrar tokens en futuras ediciones.
- **Vista `Ruta`** con mapa visual agrupado por `A1 / A2 / B1 / B2` y estado en color.
- **Vista `Mini-lección` (antes de practicar)** + hoja inferior **`? Ver regla`** dentro de cualquier reto.
- **Cierre de sesión mejorado** mostrando qué reglas subieron de etapa y el siguiente paso recomendado.
- **Quién lo hace:**
  - *Yo:* arquitectura de vistas, CSS cálido y micro-interacciones (`DESIGN.md` actualizado).
  - **`opencode` (tareas simples):** extraer textos/tooltips de onboarding y glosario de etiquetas de error legibles (`src/data/errorLabels.ts`) en español amigable.

### Parte 4 — Expansión real de contenido (fin a las lecciones cortas)
Meta concreta de **Qalam v2.0** (más del **triple** de ejercicios actuales):

| Idioma | Antes (v1.1) | Meta v2.0 | Unidades / Enfoque |
| :--- | :--- | :--- | :--- |
| **Inglés (`en`)** | 8 reglas / 16 retos | **18 reglas / ~85 retos** (en 5 unidades A1→B2) | Base y sujeto, Auxiliares y preguntas, Tiempo y preposiciones, Modales/Make vs Do/Phrasals, Perfectos y Condicionales. |
| **Portugués BR (`pt-BR`)** | 8 reglas / 14 retos | **18 reglas / ~85 retos** (en 5 unidades A1→B2) | Contracciones, Gustos y pronombres (`você`/`a gente`), Movimiento y gerundio BR, Pasados y falsos amigos, Futuro de subjuntivo y conectores. |
| **Árabe Egipcio (`arz`)** | 8 reglas / 10 retos | **16 reglas / ~72 retos** (en 4 unidades A1→B1 inicial) | Supervivencia nominal y preguntas, Presente `bi-` y futuro `ha-`, Negaciones (`mish` / `ma-...-sh`) y `ʿand-`, Pasado cotidiano, `ʿāyez` + verbo y conectores de El Cairo. |

- Cada regla nueva incluye: **fórmula visual + mini-diálogo (2–3 líneas) + 4–5 ejercicios variados** (incluyendo `cloze_dialogue` y `transform` en `arz`).
- **Quién lo hace:**
  - *Yo:* diseño del currículo, reglas gramaticales y **revisión lingüística final** (evitar PT-PT y evitar MSA mezclado con egipcio).
  - **`opencode` (tareas simples por lotes):** generar archivos semilla JSON/TS por unidad siguiendo el esquema estricto de `AGENTS.md` + script validador de esquema (`scripts/validate-content.ts`) que verifique que toda regla tenga `>= 4` retos, `promptEs`, `targetAnswer`, `explanationEs` y diálogo válido.

### Parte 5 — Evaluador semántico Nivel 2 (opcional con la misma `GEMINI_API_KEY`)
- Conectar el frontend en modo `production` (y `transform` abierto) con **`/api/evaluate`** en Vercel cuando el evaluador local detecte una respuesta que no es exacta pero tampoco obviamente absurda (`ratio` entre `0.45` y `0.95`), ofreciendo feedback inteligente en español y aceptando sinónimos válidos.
- Degradación elegante: si no hay clave configurada o falla la red, usa el evaluador Nivel 1 local sin interrumpir la sesión.
- **Quién lo hace:**
  - *Yo:* integración segura en `/api/evaluate.ts` y manejo de estados de carga/error en `sessionView.ts`.
  - **`opencode` (tarea simple):** casos de prueba de contrato JSON para el evaluador.

### Parte 6 — QA Automatizado, Visual y Despliegue en Vercel
- Correr `scripts/validate-content.ts` + suite completa **`Vitest`** (objetivo: `30+` pruebas cubriendo migración de estado v1→v2, progreso 4 etapas, forecast, `cloze_dialogue`, validación de contenido y strict MCQ).
- `npx tsc --noEmit && npm run build`.
- **QA visual en navegador** (desktop `1280×712` y móvil `390×844`) recorriendo: Onboarding → `Hoy` → `Ruta` → Mini-lección → Práctica con `? Ver regla` → Cierre → `Progreso` → `ARZ` (RTL + vocales + diálogo).
- `git push origin main` → verificar despliegue **`READY`** en `https://qalam-grammar-pwa.vercel.app` (sin romper tu progreso ya guardado en Supabase).

---

## 5. División de tareas con `opencode` (resumen operativo)

> **Requisito importante:** `opencode` no está instalado aún en esta VM y necesita una clave de modelo (por ejemplo `GEMINI_API_KEY` en tarjeta segura) para correr en modo no interactivo (`opencode run "..."`).

| Tipo de tarea | Ejecutor | Ejemplo concreto |
| :--- | :--- | :--- |
| Limpieza, validación y scripts simples | **`opencode run`** | Borrar assets huérfanos, crear `scripts/validate-content.ts`, crear `src/data/errorLabels.ts`. |
| Generación repetitiva bajo esquema rígido | **`opencode run`** | Redactar bloques extra de ejercicios JSON/TS por unidad (que yo luego audito y corrijo). |
| Pruebas unitarias repetitivas | **`opencode run`** | Expandir `tests/progress.test.ts` y validaciones de semillas. |
| Arquitectura, pedagogía, UX/CSS y despliegue | **Yo (agente principal)** | Refactor de vistas, motor `progress.ts`, diseño de mini-lecciones y Ruta, revisión de calidad lingüística (`PT-BR` / `ARZ`), QA visual en navegador y `git push` → Vercel. |
| Alternativa si no quieres configurar `opencode` | **Yo directamente** | Ejecuto todo por fases sin detenerme en instalar ni pagar otra herramienta. |

---

## 6. Decisiones que necesito confirmar antes de empezar

1. **¿Apruebas el nuevo flujo (`Hoy` · `Ruta` · `Progreso` · `Ajustes`) y las 4 etapas de dominio?**
2. **¿Con qué idioma arrancamos la expansión grande de contenido primero** (o hacemos los 3 en paralelo de forma equilibrada: +10 reglas por idioma)?
3. **¿Cómo manejamos `opencode`?**
   - Opción A: guardas `GEMINI_API_KEY` (desbloquea **OpenCode** en terminal **y** el evaluador IA `/api/evaluate` en Vercel al mismo tiempo).
   - Opción B: procedo directamente por fases sin `opencode` para avanzar más rápido y sin configurar claves extra.
