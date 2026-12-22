import { sql } from "./db";
import { sendEmail } from "./email";
import { calendarEnabled, createCalendarEvent } from "./calendar";
import { getNumberSetting } from "./settings";
import { formatDateEs, formatTimeEs } from "./format";
import { siteBaseUrl } from "./site";

export type NotifyAppointment = {
  id: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  notes: string | null;
  starts_at: Date | string;
  ends_at: Date | string;
  service_id: number;
  google_event_id: string | null;
  manage_token: string;
};

// Mail de turno confirmado (si la clienta tiene email) + evento de Google Calendar
// con el enlace de gestión; guarda google_event_id. Compartido por Aprobar en el
// panel y por la carga de turnos del admin. Las fallas se loguean sin propagarse.
export async function notifyConfirmed(
  appt: NotifyAppointment,
  opts: { sendMail: boolean; invite?: boolean } = { sendMail: true },
): Promise<void> {
  const svc = await sql`SELECT name FROM services WHERE id = ${appt.service_id}`;
  const serviceName = svc[0]?.name ?? "tu servicio";
  const fecha = formatDateEs(appt.starts_at);
  const hora = formatTimeEs(appt.starts_at);

  if (opts.sendMail && appt.customer_email) {
    try {
      const cashDiscount = await getNumberSetting("cash_discount_percent", 20);
      let bodyHtml = `<p>Hola ${appt.customer_name},</p>`;
      bodyHtml += `<p>Tu turno para <strong>${serviceName}</strong> el <strong>${fecha}</strong> a las <strong>${hora} hs</strong> quedó <strong>confirmado</strong>. ¡Te esperamos!</p>`;
      if (cashDiscount > 0) bodyHtml += `<p>Recordá que abonando en efectivo tenés <strong>${cashDiscount}% de descuento</strong>.</p>`;
      bodyHtml += `<p>Para modificar o cancelar tu turno (hasta 24 hs antes): <a href="${siteBaseUrl()}/turno/${appt.manage_token}">${siteBaseUrl()}/turno/${appt.manage_token}</a></p>`;
      await sendEmail({
        to: appt.customer_email,
        subject: "¡Tu turno está confirmado! · GM Nails Studio",
        title: "¡Tu turno está confirmado!",
        body: bodyHtml,
      });
    } catch (e) {
      console.error("Error email estado turno", e);
    }
  }

  if (!appt.google_event_id && calendarEnabled()) {
    try {
      const eventId = await createCalendarEvent({
        serviceName,
        customerName: appt.customer_name,
        customerPhone: appt.customer_phone,
        customerEmail: opts.invite === false ? null : appt.customer_email,
        notes: appt.notes ?? "",
        startsAt: appt.starts_at,
        endsAt: appt.ends_at,
        manageUrl: `${siteBaseUrl()}/turno/${appt.manage_token}`,
      });
      if (eventId) await sql`UPDATE appointments SET google_event_id = ${eventId} WHERE id = ${appt.id}`;
    } catch (e) {
      console.error("Error Google Calendar", e);
    }
  }
}
