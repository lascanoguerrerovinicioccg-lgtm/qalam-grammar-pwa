# Parte 1 — Semillas Modulares por Unidad (`src/data/{en,ptBR,arz}/`)

## Propósito y alcance
Dividir los 3 archivos monolíticos de contenido (`seedsEn.ts`, `seedsPtBR.ts`, `seedsArz.ts`, de 932–1107 líneas c/u) en módulos independientes por unidad CEFR (<300 líneas cada uno).

## Archivos
- `src/data/en/`: `u1.ts` (`243` lín.), `u2.ts` (`238`), `u3.ts` (`238`), `u4.ts` (`240`), `index.ts` (`8`).
- `src/data/ptBR/`: `u1.ts` (`233`), `u2.ts` (`229`), `u3.ts` (`231`), `u4.ts` (`233`), `index.ts` (`8`).
- `src/data/arz/`: `u1.ts` (`276`), `u2.ts` (`277`), `u3.ts` (`276`), `u4.ts` (`272`), `index.ts` (`8`).
- Re-exports retrocompatibles: `src/data/seedsEn.ts`, `seedsPtBR.ts`, `seedsArz.ts` (`1` línea c/u).

## Contratos y validación
- Todos exportan `<LANG>_U<N>_RULES` y `<LANG>_U<N>_EXERCISES` tipados con `src/types.ts`.
- Validado automáticamente por `scripts/validate-content.mjs` (`npm run validate`).
