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

Variables de entorno: ver `.env.example`.

Emails: la prioridad es **Gmail SMTP > Resend > modo dev** (log en consola). Con Gmail no hace
falta dominio propio: hay que activar la verificación en dos pasos en la cuenta de Google de la
dueña, crear una "contraseña de aplicación" en https://myaccount.google.com/apppasswords y
pegarla SIN espacios como `GMAIL_APP_PASSWORD` en `.env.local` y en las variables de Vercel
(junto con `GMAIL_USER`). Ojo: Gmail tiene un límite de envíos diarios (cientos por día) y
reescribe el remitente a la cuenta autenticada, por eso `EMAIL_FROM` solo aporta el nombre
visible. Sin Gmail, con `RESEND_API_KEY` se usa Resend como antes. Sin ninguna de las dos,
los emails se loguean en la consola (modo dev). Sin `BLOB_READ_WRITE_TOKEN` las imágenes se guardan en
`public/uploads` (local). La contraseña de admin se define con `ADMIN_PASSWORD_HASH`:
generar un hash bcrypt con
`node -e "console.log(require('bcryptjs').hashSync('TU_PASSWORD',10))"`.

## Comandos

- `npm run dev` / `build` / `start` / `lint`
- `npm test` — tests Vitest (slots, validación y doble reserva contra la DB real)
- `npm run db:migrate` — aplica migraciones de `db/migrations` (versionadas, idempotentes)
- `npm run db:seed` — seed idempotente: servicios, horario semanal, settings, testimonios de ejemplo

## Google Calendar (opcional)

Los turnos confirmados en el panel se espejan en el Google Calendar de la dueña y la
clienta recibe la invitación y recordatorios desde Google. Sin las variables de entorno
de Google, todo es no-op y la app funciona igual que antes.

Pasos (una sola vez):

1. Crear un proyecto en [Google Cloud](https://console.cloud.google.com/) y habilitar
   la **Google Calendar API**.
2. Configurar la pantalla de consentimiento OAuth tipo **Externo** y **publicarla**
   (estado "En producción"): si queda en "Testing" el refresh token vence a los 7 días.
   Google mostrará un aviso de "app no verificada" que se acepta una sola vez.
3. Crear una credencial OAuth tipo **App de escritorio** y copiar client ID y secret.
4. Cargar `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env.local`.
5. Correr `npm run google:auth`, abrir la URL que imprime, aceptar los permisos y copiar
   el refresh token que aparece en la terminal.
6. Guardar `GOOGLE_REFRESH_TOKEN` en `.env.local` y en las variables de entorno de Vercel
   (junto con `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`). Opcionalmente
   `GOOGLE_CALENDAR_ID` para usar un calendario distinto del principal.

## Gestión del turno por la clienta

Cada turno tiene un enlace personal secreto (`/turno/<token>` de 64 hex, sin login) que se
muestra al finalizar la reserva y se envía en los emails de solicitud y confirmación. Desde
ese enlace la clienta puede cancelar o reprogramar su turno hasta `manage_cutoff_hours`
horas antes (setting en la base, 24 por defecto). Al reprogramar un turno confirmado, el
turno vuelve a quedar **pendiente de confirmación** y el evento viejo de Google Calendar se
elimina; al confirmarlo de nuevo desde el panel se crea el evento nuevo. Los tokens no se
indexan (robots) y los enlaces no vencen, pero la acción exige el plazo.

## Descuento por pago en efectivo

El ajuste `cash_discount_percent` (entero 0–90, por defecto 20 si no existe la fila) controla el
descuento que se muestra en el hero, la sección de servicios, el flujo de reserva y los mails de
solicitud y confirmación. Se edita desde el panel en **Admin → Contenido → Descuento por pago en
efectivo (%)**; con **0** se desactiva todo lo relacionado a la promo. Los precios en efectivo se
calculan redondeando a centenas (`src/lib/pricing.ts`).

## Agenda de clientas y turnos desde el admin

El panel tiene una agenda de clientas (**Admin → Clientas**) con ficha (teléfono como clave,
email/Instagram/cumpleaños opcionales, notas internas) e historial de turnos. Las reservas del
sitio crean o reutilizan la ficha por teléfono automáticamente sin pisar datos. Desde
**Admin → Turnos → Nuevo turno** la dueña puede cargar turnos que quedan confirmados
directamente, con el mismo mail y evento de Calendar que una confirmación del panel.
Después de aplicar la migración 0004, correr una sola vez `npm run db:backfill-customers`
para crear las fichas de los turnos ya existentes.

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
