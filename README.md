# Qalam — Gramática Activa (PWA)

Entrenador personal de gramática activa *mobile-first* con **repetición espaciada FSRS (`ts-fsrs`)**, **mini-lecciones con diálogos**, **evaluación diagnóstica CEFR** y soporte **offline-first + sincronización Supabase** para:
- **Inglés (`en`)** — A1 → B2
- **Portugués Brasileño (`pt-BR`)** — A1 → B2 (sin mezcla con PT-PT)
- **Árabe Egipcio (`arz` / Masry)** — A1 → A2+ (RTL, toggle de *harakat*/vocales y transliteración latina)

**Producción:** https://qalam-grammar-pwa.vercel.app

## Flujo híbrido (Local + Nube)
1. **Clonar en tu equipo local:**
   ```bash
   git clone https://github.com/lascanoguerrerovinicioccg-lgtm/qalam-grammar-pwa.git
   cd qalam-grammar-pwa
   npm install
   ```
2. **Compartir tus skills entre local y nube:**
   Copia tu skill `Enrutador de Tareas: OpenCode CLI` en:
   `.agents/skills/opencode-router/SKILL.md`
   y haz `git push`. Antigravity prioriza `.agents/skills/` del repositorio tanto en local como en sesiones remotas.
3. **Variables opcionales (`.env.local`):** copia `.env.example` para activar sincronización Supabase en local.
4. **Comandos:**
   ```bash
   npm run dev                        # desarrollo local
   node scripts/validate-content.mjs  # valida integridad de reglas, diálogos y retos
   npm test                           # suite Vitest
   npm run build                      # typecheck + bundle producción
   ```
5. **Despliegue:** cada `git push origin main` despliega automáticamente en Vercel.

## Documentación
- Plan detallado v2.0: [`docs/plan-mejora-qalam-v2.md`](docs/plan-mejora-qalam-v2.md)
- Reglas para agentes y OpenCode: [`AGENTS.md`](AGENTS.md)
- Sistema de diseño (Stitch `DESIGN.md`): [`DESIGN.md`](DESIGN.md)
- Esquema Supabase RLS: [`supabase/schema.sql`](supabase/schema.sql)
