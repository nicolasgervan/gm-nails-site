import { NextRequest, NextResponse, after } from "next/server";
import { sql } from "@/lib/db";
import { isValidManageToken, canManage } from "@/lib/manage";
import { rateLimit } from "@/lib/ratelimit";
import { getNumberSetting, getContactSettings } from "@/lib/settings";
import { sendEmail } from "@/lib/email";
import { deleteCalendarEvent, calendarEnabled } from "@/lib/calendar";
import { formatDateEs, formatTimeEs } from "@/lib/format";

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`manage:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Demasiados intentos. Probá en unos minutos." }, { status: 429 });
  }
  const { token } = await params;
  if (!isValidManageToken(token)) {
    return NextResponse.json({ error: "Enlace inválido" }, { status: 404 });
  }
  const cutoffHours = await getNumberSetting("manage_cutoff_hours", 24);

  type Row = {
    id: number;
    status: string;
    starts_at: Date;
    ends_at: Date;
    customer_name: string;
    customer_email: string;
    google_event_id: string | null;
    service_name: string;
  };
  type Result = { row: Row } | { failure: { status: number; error: string } };
  let result: Result;
  try {
    result = await sql.begin(async (tx) => {
      const rows = await tx`
        SELECT a.id, a.status, a.starts_at, a.ends_at, a.customer_name, a.customer_email, a.google_event_id, s.name AS service_name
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
      await tx`
        UPDATE appointments
        SET status = 'cancelled', cancelled_by = 'customer', google_event_id = NULL, updated_at = now()
        WHERE id = ${r.id}`;
      return { row: r } as Result;
    });
  } catch (e) {
    console.error("Error cancelando turno por enlace", e);
    return NextResponse.json({ error: "No pudimos cancelar el turno. Probá de nuevo." }, { status: 500 });
  }
  if ("failure" in result) return NextResponse.json({ error: result.failure.error }, { status: result.failure.status });

  const appt = result.row;
  const fechaLinda = formatDateEs(appt.starts_at);
  const horaLinda = formatTimeEs(appt.starts_at);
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
        subject: `Turno cancelado por la clienta: ${appt.customer_name} · ${appt.service_name}`,
        title: "Turno cancelado por la clienta",
        body: `<p><strong>${appt.customer_name}</strong> canceló su turno de <strong>${appt.service_name}</strong> del <strong>${fechaLinda}</strong> a las <strong>${horaLinda} hs</strong>.</p>`,
      });
    } catch (e) {
      console.error("Error email aviso cancelación", e);
    }
    if (appt.customer_email) {
      try {
      await sendEmail({
        to: appt.customer_email,
        subject: "Tu turno fue cancelado · GM Nails Studio",
        title: "Turno cancelado",
        body: `<p>Hola ${appt.customer_name},</p>
          <p>Tu turno de <strong>${appt.service_name}</strong> del <strong>${fechaLinda}</strong> a las <strong>${horaLinda} hs</strong> quedó <strong>cancelado</strong>.</p>
          <p>Si querés reservar otro horario, entrá al sitio y elegí el que te quede mejor.</p>`,
      });
      } catch (e) {
        console.error("Error email clienta cancelación", e);
      }
    }
  });

  return NextResponse.json({ ok: true });
}
