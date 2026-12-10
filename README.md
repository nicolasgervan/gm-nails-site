# GM Nails Studio

Sitio web de GM Nails Studio (manicuría y pedicuría, Tandil): one-page pública con
reserva de turnos online y panel de administración. Next.js (App Router) + Tailwind +
Postgres + Resend.

## Setup local

Requisitos: Node 20+, Postgres corriendo en local.

```bash
npm install
cp .env.example .env.local   # completar valores
createdb gm_nails            # o: psql -d postgres -c "CREATE DATABASE gm_nails"
npm run db:migrate
npm run db:seed
npm run logo:optimize        # genera public/logo*.webp, favicon y og-image desde assets/logo.jpg
npm run dev                  # http://localhost:3000
```

Variables de entorno: ver `.env.example`. Sin `RESEND_API_KEY` los emails se loguean
en la consola (modo dev). Sin `BLOB_READ_WRITE_TOKEN` las imágenes se guardan en
`public/uploads` (local). La contraseña de admin se define con `ADMIN_PASSWORD_HASH`:
generar un hash bcrypt con
`node -e "console.log(require('bcryptjs').hashSync('TU_PASSWORD',10))"`.

## Comandos

- `npm run dev` / `build` / `start` / `lint`
- `npm test` — tests Vitest (slots, validación y doble reserva contra la DB real)
- `npm run db:migrate` — aplica migraciones de `db/migrations` (versionadas, idempotentes)
- `npm run db:seed` — seed idempotente: servicios, horario semanal, settings, testimonios de ejemplo

## Deploy (Vercel)

1. Crear base Postgres gestionada (Supabase o Neon) y copiar la `DATABASE_URL`.
2. En Vercel: importar el repo y configurar las variables de entorno (`DATABASE_URL`,
   `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, `RESEND_API_KEY`,
   `EMAIL_FROM`, `NOTIFY_EMAIL`, `BLOB_READ_WRITE_TOKEN`, `NEXT_PUBLIC_SITE_URL`).
   El SSL se activa solo cuando la URL no es localhost.
3. Ejecutar migraciones y seed una sola vez contra la base de producción:
   `DATABASE_URL=... npm run db:migrate && DATABASE_URL=... npm run db:seed`
   (o correrlos localmente apuntando a la base remota).
4. Emails: crear el dominio en Resend y usar `EMAIL_FROM` verificado. Imágenes: crear
   un store de Vercel Blob y copiar el token.

## Estructura

- `src/app/page.tsx` — one-page pública (hero, sobre mí, servicios, turnos, galería,
  testimonios, contacto, footer) + SEO/JSON-LD.
- `src/components/BookingFlow.tsx` — flujo de reserva (servicio → calendario → horarios → datos).
- `src/app/api/availability` y `src/app/api/appointments` — endpoints públicos.
- `src/app/admin` — panel protegido (turnos, disponibilidad, servicios, contenido).
- `src/lib/availability.ts` — cálculo puro de slots (testeado en `tests/`).
- `db/migrations` — SQL versionado con constraint de exclusión anti doble-reserva.
