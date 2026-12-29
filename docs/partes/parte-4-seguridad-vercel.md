# Parte 4 — Endurecimiento HTTP en Vercel (`vercel.json`)

## Propósito y alcance
Añadir cabeceras de seguridad estándar sin romper instalación PWA ni dictado por voz.

## Cambios aplicados
- `X-Frame-Options: DENY` — Previene *clickjacking* en iframes externos.
- `Permissions-Policy: camera=(), geolocation=(), microphone=(self)` — Bloquea cámara y geolocalización; conserva `microphone=(self)` para Web Speech API en modo producción libre.
- Se preservan: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `/sw.js` con `no-cache, no-store, must-revalidate` y `/manifest.webmanifest`.
