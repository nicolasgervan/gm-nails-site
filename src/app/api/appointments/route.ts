import { NextRequest, NextResponse, after } from "next/server";
import { sql } from "@/lib/db";
import { appointmentSchema } from "@/lib/validation";
import { getContactSettings, getNumberSetting } from "@/lib/settings";
import { sendEmail } from "@/lib/email";
import { rateLimit } from "@/lib/ratelimit";
import { resolveSlot } from "@/lib/booking";
import { siteBaseUrl } from "@/lib/site";
import { upsertCustomerByPhone } from "@/lib/customers";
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
  const wanted = await resolveSlot({ durationMin: service.duration_min, date: input.date, time: input.time });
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
      RETURNING id, manage_token`;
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

  // Agenda de clientas: crear/reutilizar la ficha por teléfono y vincular el turno.
  // Nunca rompe la reserva: cualquier falla solo se loguea sin PII.
  try {
    const customer = await upsertCustomerByPhone(sql, {
      name: input.customerName,
      phone: input.customerPhone,
      email: input.customerEmail,
    });
    if (customer?.id) {
      await sql`UPDATE appointments SET customer_id = ${customer.id} WHERE id = ${inserted.id} AND customer_id IS NULL`;
    }
  } catch (e) {
    console.error("Error agenda de clientas", e instanceof Error ? e.message : "desconocido");
  }

  const fechaLinda = formatDateEs(wanted.start);
  const horaLinda = formatTimeEs(wanted.start);

  const settings = await getContactSettings();
  const notifyTo = process.env.NOTIFY_EMAIL ?? process.env.ADMIN_EMAIL ?? settings.email;

  // Emails post-respuesta: after() garantiza que se completen en serverless
  // sin demorar el 201 a la clienta; una falla de email nunca rompe la reserva
  after(async () => {
    let cashDiscount = 0;
    try {
      cashDiscount = await getNumberSetting("cash_discount_percent", 20);
    } catch (e) {
      console.error("Error leyendo cash_discount_percent", e);
    }
    try {
      await sendEmail({
        to: input.customerEmail,
        subject: "Recibimos tu solicitud de turno · GM Nails Studio",
        title: "¡Gracias por tu reserva!",
        body: `<p>Hola ${input.customerName},</p>
          <p>Recibimos tu solicitud de turno para <strong>${service.name}</strong> el <strong>${fechaLinda}</strong> a las <strong>${horaLinda} hs</strong>.</p>
          <p>Tu turno está <strong>pendiente de confirmación</strong>: te vamos a escribir a la brevedad para confirmarlo.</p>
          ${cashDiscount > 0 ? `<p>Recordá que abonando en efectivo tenés <strong>${cashDiscount}% de descuento</strong>.</p>` : ""}
          <p>Para modificar o cancelar tu turno (hasta 24 hs antes): <a href="${siteBaseUrl()}/turno/${inserted.manage_token}">${siteBaseUrl()}/turno/${inserted.manage_token}</a></p>`,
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

  return NextResponse.json({ ok: true, id: inserted.id, manageToken: inserted.manage_token }, { status: 201 });
}
