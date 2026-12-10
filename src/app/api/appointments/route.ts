import { NextRequest, NextResponse, after } from "next/server";
import { sql } from "@/lib/db";
import { appointmentSchema } from "@/lib/validation";
import { computeSlots, TIMEZONE, type WeeklyRow, type ExceptionRow } from "@/lib/availability";
import { getNumberSetting, getContactSettings } from "@/lib/settings";
import { sendEmail } from "@/lib/email";
import { rateLimit } from "@/lib/ratelimit";
import { TZDate } from "@date-fns/tz";
import { formatDateEs, formatTimeEs } from "@/lib/format";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`appt:${ip}`, 5, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Demasiados intentos. Probá en unos minutos." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }
  const parsed = appointmentSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "Datos inválidos" }, { status: 422 });
  }
  const input = parsed.data;

  // Honeypot: si viene completo, es un bot. Fingir éxito sin crear nada.
  if (input.website) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const svcRows = await sql`SELECT id, name, duration_min FROM services WHERE id = ${input.serviceId} AND active`;
  if (!svcRows.length) {
    return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
  }
  const service = svcRows[0];

  // Revalidar disponibilidad en el servidor: el horario debe ser un slot real y libre
  const [weekly, exceptions, minNotice] = await Promise.all([
    sql`SELECT weekday, start_time, end_time FROM weekly_availability`,
    sql`SELECT date, start_time, end_time, type FROM availability_exceptions WHERE date = ${input.date}`,
    getNumberSetting("min_notice_hours", 0),
  ]);
  const dayStart = new TZDate(`${input.date}T00:00:00`, TIMEZONE);
  const busy = await sql`
    SELECT starts_at, ends_at FROM appointments
    WHERE status IN ('pending','confirmed')
      AND starts_at < ${new Date(dayStart.getTime() + 86400000)} AND ends_at > ${dayStart}`;
  const slots = computeSlots({
    date: input.date,
    durationMin: service.duration_min,
    weekly: weekly as unknown as WeeklyRow[],
    exceptions: exceptions as unknown as ExceptionRow[],
    busy: busy as unknown as { starts_at: Date; ends_at: Date }[],
    now: new Date(),
    minNoticeHours: minNotice,
  });
  const wanted = slots.find(
    (s) =>
      new TZDate(s.start, TIMEZONE).getHours() === Number(input.time.slice(0, 2)) &&
      new TZDate(s.start, TIMEZONE).getMinutes() === Number(input.time.slice(3, 5)),
  );
  if (!wanted) {
    return NextResponse.json(
      { error: "Ese horario no está disponible. Elegí otro, por favor." },
      { status: 409 },
    );
  }

  let inserted;
  try {
    const rows = await sql`
      INSERT INTO appointments (service_id, starts_at, ends_at, customer_name, customer_phone, customer_email, notes)
      VALUES (${service.id}, ${wanted.start}, ${wanted.end}, ${input.customerName}, ${input.customerPhone}, ${input.customerEmail}, ${input.notes})
      RETURNING id`;
    inserted = rows[0];
  } catch (err) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23P01") {
      return NextResponse.json(
        { error: "Ese horario acaba de ser ocupado. Elegí otro, por favor." },
        { status: 409 },
      );
    }
    throw err;
  }

  const fechaLinda = formatDateEs(wanted.start);
  const horaLinda = formatTimeEs(wanted.start);

  const settings = await getContactSettings();
  const notifyTo = process.env.NOTIFY_EMAIL ?? process.env.ADMIN_EMAIL ?? settings.email;

  // Emails post-respuesta: after() garantiza que se completen en serverless
  // sin demorar el 201 a la clienta; una falla de email nunca rompe la reserva
  after(async () => {
    try {
      await sendEmail({
        to: input.customerEmail,
        subject: "Recibimos tu solicitud de turno · GM Nails Studio",
        title: "¡Gracias por tu reserva!",
        body: `<p>Hola ${input.customerName},</p>
          <p>Recibimos tu solicitud de turno para <strong>${service.name}</strong> el <strong>${fechaLinda}</strong> a las <strong>${horaLinda} hs</strong>.</p>
          <p>Tu turno está <strong>pendiente de confirmación</strong>: te vamos a escribir a la brevedad para confirmarlo.</p>`,
      });
    } catch (e) {
      console.error("Error email clienta", e);
    }
    try {
      await sendEmail({
        to: notifyTo,
        subject: `Nuevo turno pendiente: ${input.customerName} · ${service.name}`,
        title: "Nuevo turno pendiente",
        body: `<p><strong>${input.customerName}</strong> pidió turno para <strong>${service.name}</strong> el <strong>${fechaLinda}</strong> a las <strong>${horaLinda} hs</strong>.</p>
          <p>WhatsApp: ${input.customerPhone} · Email: ${input.customerEmail}</p>
          ${input.notes ? `<p>Notas: ${input.notes}</p>` : ""}
          <p>Ingresá al panel para confirmarlo o rechazarlo.</p>`,
      });
    } catch (e) {
      console.error("Error email aviso", e);
    }
  });

  return NextResponse.json({ ok: true, id: inserted.id }, { status: 201 });
}
