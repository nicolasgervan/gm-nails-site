"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/email";
import { saveImage, validateImage } from "@/lib/storage";
import { serviceSchema, testimonialSchema } from "@/lib/validation";
import { formatDateEs, formatTimeEs } from "@/lib/format";
import { calendarEnabled, createCalendarEvent, deleteCalendarEvent } from "@/lib/calendar";
import { siteBaseUrl } from "@/lib/site";
import { getNumberSetting } from "@/lib/settings";


// ---------- Turnos ----------

const statusActions = {
  confirm: { status: "confirmed", title: "¡Tu turno está confirmado!", verb: "confirmado" },
  reject: { status: "rejected", title: "Sobre tu turno", verb: "rechazado" },
  cancel: { status: "cancelled", title: "Sobre tu turno", verb: "cancelado" },
} as const;

export async function updateAppointmentStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const action = String(formData.get("action") ?? "") as keyof typeof statusActions;
  const reason = String(formData.get("reason") ?? "").slice(0, 300);
  const conf = statusActions[action];
  if (!id || !conf) return void console.warn("Acción inválida");

  const rows = await sql`
    UPDATE appointments
    SET status = ${conf.status}, rejection_reason = ${action === "reject" && reason ? reason : null},
        cancelled_by = ${action === "cancel" ? "admin" : null}, updated_at = now()
    WHERE id = ${id}
    RETURNING id, customer_name, customer_email, customer_phone, notes, starts_at, ends_at, service_id, google_event_id, manage_token`;
  if (!rows.length) return void console.warn("Turno no encontrado");
  const appt = rows[0];
  const svc = await sql`SELECT name FROM services WHERE id = ${appt.service_id}`;
  const serviceName = svc[0]?.name ?? "tu servicio";
  const cashDiscount = await getNumberSetting("cash_discount_percent", 20);
  const fecha = formatDateEs(appt.starts_at);
  const hora = formatTimeEs(appt.starts_at);

  let bodyHtml = `<p>Hola ${appt.customer_name},</p>`;
  if (action === "confirm") {
    bodyHtml += `<p>Tu turno para <strong>${serviceName}</strong> el <strong>${fecha}</strong> a las <strong>${hora} hs</strong> quedó <strong>confirmado</strong>. ¡Te esperamos!</p>`;
    if (cashDiscount > 0) bodyHtml += `<p>Recordá que abonando en efectivo tenés <strong>${cashDiscount}% de descuento</strong>.</p>`;
    bodyHtml += `<p>Para modificar o cancelar tu turno (hasta 24 hs antes): <a href="${siteBaseUrl()}/turno/${appt.manage_token}">${siteBaseUrl()}/turno/${appt.manage_token}</a></p>`;
  } else {
    bodyHtml += `<p>Tu turno para <strong>${serviceName}</strong> el <strong>${fecha}</strong> a las <strong>${hora} hs</strong> fue <strong>${conf.verb}</strong>.</p>`;
    if (reason) bodyHtml += `<p>Motivo: ${reason}</p>`;
    bodyHtml += `<p>Cualquier duda, escribinos y buscamos otra fecha.</p>`;
  }

  // El cambio de estado ya quedó registrado: el email se completa post-respuesta
  // y su falla no revierte la acción, solo se loguea
  after(async () => {
    try {
      await sendEmail({
        to: appt.customer_email,
        subject: `${conf.title} · GM Nails Studio`,
        title: conf.title,
        body: bodyHtml,
      });
    } catch (e) {
      console.error("Error email estado turno", e);
    }
    if (action === "confirm" && !appt.google_event_id && calendarEnabled()) {
      try {
        const eventId = await createCalendarEvent({
          serviceName,
          customerName: appt.customer_name,
          customerPhone: appt.customer_phone,
          customerEmail: appt.customer_email,
          notes: appt.notes ?? "",
          startsAt: appt.starts_at,
          endsAt: appt.ends_at,
          manageUrl: `${siteBaseUrl()}/turno/${appt.manage_token}`,
        });
        if (eventId) await sql`UPDATE appointments SET google_event_id = ${eventId} WHERE id = ${appt.id}`;
      } catch (e) {
        console.error("Error Google Calendar", e);
      }
    } else if ((action === "reject" || action === "cancel") && appt.google_event_id) {
      try {
        await deleteCalendarEvent(appt.google_event_id);
        await sql`UPDATE appointments SET google_event_id = NULL WHERE id = ${appt.id}`;
      } catch (e) {
        console.error("Error Google Calendar", e);
      }
    }
  });

  revalidatePath("/admin/turnos");
  return;
}

// ---------- Disponibilidad ----------

export async function addWeeklyWindow(formData: FormData) {
  await requireAdmin();
  const weekday = Number(formData.get("weekday"));
  const start = String(formData.get("start_time") ?? "");
  const end = String(formData.get("end_time") ?? "");
  if (!(weekday >= 0 && weekday <= 6) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || start >= end) {
    return void console.warn("Datos inválidos");
  }
  await sql`INSERT INTO weekly_availability (weekday, start_time, end_time) VALUES (${weekday}, ${start}, ${end})`;
  revalidatePath("/admin/disponibilidad");
  return;
}

export async function deleteWeeklyWindow(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (id) await sql`DELETE FROM weekly_availability WHERE id = ${id}`;
  revalidatePath("/admin/disponibilidad");
  return;
}

export async function addException(formData: FormData) {
  await requireAdmin();
  const date = String(formData.get("date") ?? "");
  const type = String(formData.get("type") ?? "");
  const start = String(formData.get("start_time") ?? "");
  const end = String(formData.get("end_time") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 200);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !["block", "extra"].includes(type)) return void console.warn("Datos inválidos");
  const hasRange = /^\d{2}:\d{2}$/.test(start) && /^\d{2}:\d{2}$/.test(end) && start < end;
  if (type === "extra" && !hasRange) return void console.warn("El horario extra necesita rango válido");
  await sql`INSERT INTO availability_exceptions (date, start_time, end_time, type, note)
    VALUES (${date}, ${hasRange ? start : null}, ${hasRange ? end : null}, ${type}, ${note})`;
  revalidatePath("/admin/disponibilidad");
  return;
}

export async function deleteException(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (id) await sql`DELETE FROM availability_exceptions WHERE id = ${id}`;
  revalidatePath("/admin/disponibilidad");
  return;
}

// ---------- Servicios ----------

export async function saveService(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id")) || null;
  const priceRaw = formData.get("price_ars");
  const parsed = serviceSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    duration_min: formData.get("duration_min"),
    price_ars: priceRaw === "" || priceRaw === null ? null : priceRaw,
    active: formData.get("active") === "on" || formData.get("active") === "true",
    sort_order: formData.get("sort_order") ?? 0,
  });
  if (!parsed.success) return void console.warn(parsed.error.issues[0]?.message ?? "Datos inválidos");
  const s = parsed.data;
  if (id) {
    await sql`UPDATE services SET name=${s.name}, description=${s.description}, duration_min=${s.duration_min},
      price_ars=${s.price_ars ?? null}, active=${s.active}, sort_order=${s.sort_order} WHERE id=${id}`;
  } else {
    await sql`INSERT INTO services (name, description, duration_min, price_ars, active, sort_order)
      VALUES (${s.name}, ${s.description}, ${s.duration_min}, ${s.price_ars ?? null}, ${s.active}, ${s.sort_order})`;
  }
  revalidatePath("/admin/servicios");
  revalidatePath("/");
  return;
}

export async function deleteService(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!id) return void console.warn("Datos inválidos");
  const used = await sql`SELECT 1 FROM appointments WHERE service_id = ${id} LIMIT 1`;
  if (used.length) {
    // No permitir borrar servicios con turnos: se desactiva
    await sql`UPDATE services SET active = false WHERE id = ${id}`;
    revalidatePath("/admin/servicios");
    revalidatePath("/");
    return;
  }
  await sql`DELETE FROM services WHERE id = ${id}`;
  revalidatePath("/admin/servicios");
  revalidatePath("/");
  return;
}

// ---------- Contenido ----------

export async function saveSettings(formData: FormData) {
  await requireAdmin();
  const keys = [
    "whatsapp", "whatsapp_link", "email", "address", "hours", "instagram", "instagram_url",
    "about_text", "tolerance_policy",
  ];
  for (const key of keys) {
    const v = formData.get(key);
    if (v !== null) {
      await sql`INSERT INTO site_settings (key, value) VALUES (${key}, ${sql.json(String(v).slice(0, 3000))})
        ON CONFLICT (key) DO UPDATE SET value = ${sql.json(String(v).slice(0, 3000))}`;
    }
  }
  const disc = formData.get("cash_discount_percent");
  if (disc !== null && disc !== "") {
    const n = Number(disc);
    if (Number.isFinite(n) && Number.isInteger(Math.round(n)) && n >= 0 && n <= 90) {
      await sql`INSERT INTO site_settings (key, value) VALUES ('cash_discount_percent', ${sql.json(Math.round(n))})
        ON CONFLICT (key) DO UPDATE SET value = ${sql.json(Math.round(n))}`;
    }
  }
  for (const numKey of ["min_notice_hours", "max_days_ahead"]) {
    const v = formData.get(numKey);
    if (v !== null && v !== "") {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) {
        await sql`INSERT INTO site_settings (key, value) VALUES (${numKey}, ${sql.json(n)})
          ON CONFLICT (key) DO UPDATE SET value = ${sql.json(n)}`;
      }
    }
  }
  const photo = formData.get("about_photo");
  if (photo instanceof File && photo.size > 0) {
    const err = validateImage(photo);
    if (err) return void console.warn(err);
    const url = await saveImage(photo);
    await sql`INSERT INTO site_settings (key, value) VALUES ('about_photo', ${sql.json(url)})
      ON CONFLICT (key) DO UPDATE SET value = ${sql.json(url)}`;
  }
  revalidatePath("/admin/contenido");
  revalidatePath("/");
  return;
}

export async function addGalleryImage(formData: FormData) {
  await requireAdmin();
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return void console.warn("Elegí una imagen");
  const err = validateImage(file);
  if (err) return void console.warn(err);
  const caption = String(formData.get("caption") ?? "").slice(0, 200);
  const url = await saveImage(file);
  const max = await sql`SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM gallery_images`;
  await sql`INSERT INTO gallery_images (image_url, caption, sort_order) VALUES (${url}, ${caption}, ${max[0].n})`;
  revalidatePath("/admin/contenido");
  revalidatePath("/");
  return;
}

export async function deleteGalleryImage(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (id) await sql`DELETE FROM gallery_images WHERE id = ${id}`;
  revalidatePath("/admin/contenido");
  revalidatePath("/");
  return;
}

export async function moveGalleryImage(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const dir = String(formData.get("dir"));
  if (!id) return void console.warn("Datos inválidos");
  const rows = await sql`SELECT id, sort_order FROM gallery_images ORDER BY sort_order, id`;
  const idx = rows.findIndex((r) => r.id === id);
  const swapIdx = dir === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= rows.length) return;
  const a = rows[idx];
  const b = rows[swapIdx];
  await sql`UPDATE gallery_images SET sort_order = ${b.sort_order} WHERE id = ${a.id}`;
  await sql`UPDATE gallery_images SET sort_order = ${a.sort_order} WHERE id = ${b.id}`;
  revalidatePath("/admin/contenido");
  revalidatePath("/");
  return;
}

export async function saveTestimonial(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id")) || null;
  const parsed = testimonialSchema.safeParse({
    author: formData.get("author"),
    text: formData.get("text"),
    rating: formData.get("rating") ?? 5,
    active: formData.get("active") === "on" || formData.get("active") === "true",
  });
  if (!parsed.success) return void console.warn("Datos inválidos");
  const t = parsed.data;
  if (id) {
    await sql`UPDATE testimonials SET author=${t.author}, text=${t.text}, rating=${t.rating}, active=${t.active} WHERE id=${id}`;
  } else {
    await sql`INSERT INTO testimonials (author, text, rating, active) VALUES (${t.author}, ${t.text}, ${t.rating}, ${t.active})`;
  }
  revalidatePath("/admin/contenido");
  revalidatePath("/");
  return;
}

export async function deleteTestimonial(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (id) await sql`DELETE FROM testimonials WHERE id = ${id}`;
  revalidatePath("/admin/contenido");
  revalidatePath("/");
  return;
}
