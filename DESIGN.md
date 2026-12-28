---
name: Qalam Design System
version: 1.1.0
compatible_with: google-stitch-design-md
theme_modes: [light, dark]
platforms: [mobile-pwa, desktop-web]
languages_supported: [en, pt-BR, arz]
typography:
  sans: Plus Jakarta Sans
  arabic: Noto Sans Arabic
  mono: ui-monospace
colors:
  light:
    bg: "hsl(38, 30%, 95%)"
    surface: "hsl(40, 38%, 99%)"
    subtle: "hsl(36, 22%, 91%)"
    border: "hsl(34, 16%, 84%)"
    ink: "hsl(24, 18%, 13%)"
    primary: "hsl(168, 52%, 27%)"
    ochre: "hsl(35, 76%, 40%)"
    ok: "hsl(152, 48%, 30%)"
    warn: "hsl(34, 78%, 38%)"
    err: "hsl(8, 64%, 44%)"
  dark:
    bg: "hsl(24, 14%, 10%)"
    surface: "hsl(24, 12%, 14%)"
    subtle: "hsl(24, 10%, 19%)"
    border: "hsl(24, 9%, 24%)"
    ink: "hsl(36, 22%, 93%)"
    primary: "hsl(166, 46%, 48%)"
    ochre: "hsl(37, 74%, 60%)"
spacing:
  container_max: 680px
  tap_min: 48px
  radius_md: 14px
  radius_lg: 20px
---

# Qalam — UX/UI Rationale (Stitch-Compatible `DESIGN.md`)

## Direction & Tone
Editorial study notebook aesthetic: warm paper cream background with deep emerald-teal ink and restrained ochre accents for Egyptian Arabic highlights. Zero neon gradients, zero glowing borders, zero cluttered dashboard cards.

## Mobile-First Rules
- **Single-thumb ergonomics:** Every primary CTA, chip, option card, and bottom nav item meets `>= 48px` tap target height.
- **3-language switcher:** Stacked label + badge below `480px` to prevent clipping at `360px–390px`; single-row pills at `>= 480px`.
- **Safe areas:** Bottom navigation honors `env(safe-area-inset-bottom)`.
- **Navigation switch:** Bottom 4-tab bar on `< 720px`; sticky single-row header nav on `>= 720px`.

## Multilingual & Script Accessibility
- **Self-hosted fonts:** `@fontsource/plus-jakarta-sans` + `@fontsource/noto-sans-arabic` bundled locally so typography renders crisp offline and in restricted networks.
- **Arabic RTL (`arz`):** Strict `dir="rtl"` and `unicode-bidi: isolate` when mixing Spanish prompts and Arabic blanks; `line-height: 2.0` prevents clipping *harakat* diacritics; toggleable diacritics and Latin transliteration layers.
- **Iconography:** Unified `lucide` vector icons (24×24 grid, 2px stroke), replacing mixed OS emojis.
- **WCAG Contrast:** Text pairs maintain >= 4.5:1 across both warm light and charcoal-espresso dark modes.
