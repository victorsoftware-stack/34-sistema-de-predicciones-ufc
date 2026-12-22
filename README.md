# OctagonPick — Sistema de Predicciones UFC (MMA)

Aplicación web full-stack de pronósticos deportivos de UFC (100% por puntos, sin apuestas con dinero real) construida con **Next.js (App Router)**, **TypeScript estricto**, **Tailwind CSS v4**, **Drizzle ORM** y **PostgreSQL Serverless en Neon**, desplegada en **Vercel**.

## Características Principales

- **Carteleras Reales UFC 2026–2027:** Incluye eventos reales completados (**UFC 335: Oliveira vs. Lopes**) y próximas carteleras abiertas (**UFC Fight Night: Rodríguez vs. Garcia**, **UFC 336: Van vs. Kape**, **UFC 337: Strickland vs. Imavov 2**).
- **Tale of the Tape & Consenso Comunitario:** Récord (W-L-D-NC), ranking divisional o cinturón de campeón, estatura, alcance (*reach*), guardia (*stance*), racha de últimos 5 combates y barra de consenso comunitario.
- **Motor de Puntuación Determinista e Idempotente (`src/lib/scoring.ts`):**
  - `+5 pts` Ganador correcto · `+3 pts` Método (KO/TKO, Sumisión, Decisión) · `+2 pts` Asalto exacto (o Decisión exacta).
  - Multiplicadores: **Main Event x2.0**, **Pelea de Título x1.5**, y comodín **Lock of the Night x2.0** (1 por evento).
  - Contingencias MMA: `CANCELLED`, `NO_CONTEST`, `DRAW` otorgan `0 pts`; `DQ` otorga solo puntos de ganador.
  - Recálculo atómico en transacción SQL con bitácora auditable (`audit_logs`).
- **Anti-Trampa & Seguridad OWASP Top 10:**
  - Bloqueo estricto usando el reloj UTC del servidor (`locks_at`).
  - Ocultamiento de picks de otros jugadores en API y UI antes del cierre oficial.
  - RBAC (Admin / Moderador / Jugador), protección anti-IDOR en ligas privadas, contraseñas con `bcryptjs`, sesiones `HttpOnly`/`SameSite=Lax`, rate limiting, verificación de origen CSRF y cabeceras HTTP endurecidas (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`).
- **UI/UX Fight Night:** 100% Responsive Mobile-First, Modo Diurno/Nocturno (Light/Dark) persistente, Multi-idioma completo **Español / Inglés**, cuentas regresivas locales y alertas de combates sin pronosticar.

## Cuenta Personal Preconfigurada (Seed)
- **Admin:** `victor@octagonpick.app` / `AdminUFC2026!`

## Comandos Locales

```bash
npm install
cp .env.example .env.local
npx drizzle-kit push
npm run db:seed
npm run dev
```

## Pruebas y Calidad

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
```
