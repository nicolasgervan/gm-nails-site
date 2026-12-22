"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { addMinutes } from "date-fns";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { customerSchema, upsertCustomerByPhone } from "@/lib/customers";
import { resolveSlot } from "@/lib/booking";
import { zonedDateTime } from "@/lib/availability";
import { notifyConfirmed } from "@/lib/appointmentNotifications";

const baseSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().trim().max(500).optional().default(""),
});

function errorUrl(msg: string): string {
  return `/admin/turnos/nuevo?error=${encodeURIComponent(msg)}`;
}

export async function createAdminAppointment(formData: FormData) {
  await requireAdmin();

  const base = baseSchema.safeParse({
    serviceId: formData.get("serviceId"),
    date: formData.get("date") ?? "",
    time: formData.get("time") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!base.success) redirect(errorUrl("Revisá los datos del turno: servicio, fecha y horario son obligatorios."));
  const input = base.data;

  const override = formData.get("override") === "on";
  const notify = formData.get("notify") === "on";

  // Resolver la clienta: por id de ficha o cargando una nueva
  const customerIdRaw = String(formData.get("customerId") ?? "");
  let customer: { id: number; name: string; phone: string; email: string | null };
  if (customerIdRaw && /^\d+$/.test(customerIdRaw)) {
    const rows = await sql`SELECT id, name, phone, email FROM customers WHERE id = ${Number(customerIdRaw)}`;
    if (!rows.length) redirect(errorUrl("La ficha de la clienta no existe. Cargala de nuevo."));
    customer = rows[0] as never;
  } else {
    const parsed = customerSchema.safeParse({
      name: formData.get("name") ?? "",
      phone: formData.get("phone") ?? "",
      email: formData.get("email") ?? "",
      instagram: formData.get("instagram") ?? "",
      birthday: formData.get("birthday") ?? "",
      notes: "",
    });
    if (!parsed.success) redirect(errorUrl(parsed.error.issues[0]?.message ?? "Datos de la clienta inválidos."));
    const c = parsed.data;
    try {
      const up = await upsertCustomerByPhone(sql, { name: c.name, phone: c.phone, email: c.email });
      // Completar instagram/cumpleaños solo si la ficha no los tiene (nunca se pisan datos)
      if (c.instagram || c.birthday) {
        await sql`UPDATE customers SET instagram = COALESCE(instagram, ${c.instagram}),
          birthday = COALESCE(birthday, ${c.birthday}), updated_at = now() WHERE id = ${up.id}`;
      }
      const rows = await sql`SELECT id, name, phone, email FROM customers WHERE id = ${up.id}`;
      customer = rows[0] as never;
    } catch (e) {
      console.error("Error upsert clienta admin", e instanceof Error ? e.message : "desconocido");
      redirect(errorUrl("No se pudo guardar la ficha de la clienta. Probá de nuevo."));
    }
  }

  const svc = await sql`SELECT id, name, duration_min FROM services WHERE id = ${input.serviceId} AND active`;
  if (!svc.length) redirect(errorUrl("Ese servicio no existe o está inactivo."));
  const service = svc[0];

  let start: Date;
  let end: Date;
  if (override) {
    start = zonedDateTime(input.date, input.time);
    end = addMinutes(start, service.duration_min);
  } else {
    const slot = await resolveSlot({ durationMin: service.duration_min, date: input.date, time: input.time });
    if (!slot) redirect(errorUrl("Ese horario no está disponible. Elegí otro o marcá «Permitir fuera del horario»."));
    start = slot.start;
    end = slot.end;
  }

  let inserted;
  try {
    const rows = await sql`
      INSERT INTO appointments (service_id, starts_at, ends_at, customer_name, customer_phone, customer_email, notes, status, customer_id)
      VALUES (${service.id}, ${start}, ${end}, ${customer.name}, ${customer.phone}, ${customer.email}, ${input.notes}, 'confirmed', ${customer.id})
      RETURNING id, customer_name, customer_email, customer_phone, notes, starts_at, ends_at, service_id, google_event_id, manage_token`;
    inserted = rows[0];
  } catch (err) {
    const pgErr = err as { code?: string };
    if (pgErr.code === "23P01") redirect(errorUrl("Ya hay un turno en ese horario. Elegí otro."));
    throw err;
  }

  // Un turno que ya empezó nunca envía mail ni crea evento. Si es futuro, el evento se crea
  // siempre en el calendario de la dueña; el mail y la invitación dependen de "Avisar".
  const enFuturo = new Date(start).getTime() > Date.now();
  if (enFuturo) {
    after(async () => {
      await notifyConfirmed(inserted as never, { sendMail: notify, invite: notify });
    });
  }

  revalidatePath("/admin/turnos");
  redirect(`/admin/turnos?view=calendario&week=${input.date}&creado=1`);
}
