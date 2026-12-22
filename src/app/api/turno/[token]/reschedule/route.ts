import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { isValidManageToken, canManage } from "@/lib/manage";
import { rateLimit } from "@/lib/ratelimit";
import { getNumberSetting, getContactSettings } from "@/lib/settings";
import { resolveSlot } from "@/lib/booking";
import { sendEmail } from "@/lib/email";
import { deleteCalendarEvent, calendarEnabled } from "@/lib/calendar";
import { formatDateEs, formatTimeEs } from "@/lib/format";

const bodySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`manage:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Demasiados intentos. Probá en unos minutos." }, { status: 429 });
  }
  const { token } = await params;
  if (!isValidManageToken(token)) {
    return NextResponse.json({ error: "Enlace inválido" }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 422 });
  }
  const cutoffHours = await getNumberSetting("manage_cutoff_hours", 24);

  type Row = {
    id: number;
    service_id: number;
    status: string;
    starts_at: Date;
    ends_at: Date;
    customer_name: string;
    customer_email: string;
    google_event_id: string | null;
    service_name: string;
    duration_min: number;
  };
  type Result =
    | { row: Row; newStart: Date }
    | { failure: { status: number; error: string } };
  let result: Result;
  try {
    result = await sql.begin(async (tx) => {
      const rows = await tx`
        SELECT a.id, a.service_id, a.status, a.starts_at, a.ends_at, a.customer_name, a.customer_email, a.google_event_id,
               s.name AS service_name, s.duration_min
        FROM appointments a JOIN services s ON s.id = a.service_id
        WHERE a.manage_token = ${token}
        FOR UPDATE OF a`;
      if (!rows.length) return { failure: { status: 404, error: "Enlace inválido" } } as Result;
      const r = rows[0] as unknown as Row;
      if (!["pending", "confirmed"].includes(r.status)) {
        return { failure: { status: 409, error: "Este turno ya no se puede modificar" } } as Result;
      }
      if (!canManage(r.starts_at, new Date(), cutoffHours)) {
        return { failure: { status: 403, error: "Pasó el plazo para modificarlo por acá. Escribinos por WhatsApp." } } as Result;
      }
      const wanted = await resolveSlot({
        durationMin: r.duration_min,
        date: parsed.data.date,
        time: parsed.data.time,
        excludeAppointmentId: r.id,
      });
      if (!wanted) return { failure: { status: 409, error: "Ese horario no está disponible" } } as Result;
      try {
        await tx`
          UPDATE appointments
          SET previous_starts_at = starts_at, starts_at = ${wanted.start}, ends_at = ${wanted.end},
              status = 'pending', google_event_id = NULL, rejection_reason = NULL, cancelled_by = NULL, updated_at = now()
          WHERE id = ${r.id}`;
      } catch (err) {
        if ((err as { code?: string }).code === "23P01") {
          return { failure: { status: 409, error: "Ese horario acaba de ser ocupado" } } as Result;
        }
        throw err;
      }
      return { row: r, newStart: wanted.start } as Result;
    });
  } catch (e) {
    console.error("Error reprogramando turno por enlace", e);
    return NextResponse.json({ error: "No pudimos reprogramar el turno. Probá de nuevo." }, { status: 500 });
  }
  if ("failure" in result) return NextResponse.json({ error: result.failure.error }, { status: result.failure.status });

  const appt = result.row;
  const newStart = result.newStart;
  const antesFecha = formatDateEs(appt.starts_at);
  const antesHora = formatTimeEs(appt.starts_at);
  const ahoraFecha = formatDateEs(newStart);
  const ahoraHora = formatTimeEs(newStart);
  after(async () => {
    if (appt.google_event_id && calendarEnabled()) {
      try {
        await deleteCalendarEvent(appt.google_event_id);
      } catch (e) {
        console.error("Error Google Calendar", e);
      }
    }
    try {
      const settings = await getContactSettings();
      const notifyTo = process.env.NOTIFY_EMAIL ?? process.env.ADMIN_EMAIL ?? settings.email;
      await sendEmail({
        to: notifyTo,
        subject: `Turno reprogramado por la clienta: ${appt.customer_name} · ${appt.service_name}`,
        title: "Turno reprogramado por la clienta (pendiente de confirmación)",
        body: `<p><strong>${appt.customer_name}</strong> reprogramó su turno de <strong>${appt.service_name}</strong>:
          antes <strong>${antesFecha}</strong> a las <strong>${antesHora} hs</strong> → ahora <strong>${ahoraFecha}</strong> a las <strong>${ahoraHora} hs</strong>.</p>
          <p>Quedó <strong>pendiente de confirmación</strong>: ingresá al panel para confirmarlo.</p>`,
      });
    } catch (e) {
      console.error("Error email aviso reprogramación", e);
    }
    if (appt.customer_email) {
      try {
      await sendEmail({
        to: appt.customer_email,
        subject: "Tu turno fue reprogramado · GM Nails Studio",
        title: "Turno reprogramado",
        body: `<p>Hola ${appt.customer_name},</p>
          <p>Tu turno de <strong>${appt.service_name}</strong> pasó del <strong>${antesFecha}</strong> a las <strong>${antesHora} hs</strong> al <strong>${ahoraFecha}</strong> a las <strong>${ahoraHora} hs</strong>.</p>
          <p>Quedó <strong>pendiente de confirmación</strong>: te vamos a escribir a la brevedad para confirmarlo.</p>`,
      });
      } catch (e) {
        console.error("Error email clienta reprogramación", e);
      }
    }
  });

  return NextResponse.json({ ok: true });
}
