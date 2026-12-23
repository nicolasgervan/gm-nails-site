import { sql } from "@/lib/db";
import { updateAppointmentStatus } from "../actions";
import ConfirmSubmitButton from "@/components/ConfirmSubmitButton";
import { whatsappNumber } from "@/lib/whatsapp";
import { siteBaseUrl } from "@/lib/site";
import { formatDateEs, formatTimeEs, formatARS } from "@/lib/format";
import { TZDate } from "@date-fns/tz";
import { TIMEZONE, zonedDateTime } from "@/lib/availability";
import { addDays, format, startOfDay } from "date-fns";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  rejected: "Rechazado",
  cancelled: "Cancelado",
};
const statusColors: Record<string, string> = {
  pending: "bg-gold/20 text-ink",
  confirmed: "bg-teal-300/40 text-ink",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-ink/10 text-ink/70",
};
const dayNames = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export default async function TurnosPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; from?: string; to?: string; view?: string; week?: string; creado?: string }>;
}) {
  const sp = await searchParams;
  const status = sp.status && statusLabels[sp.status] ? sp.status : "";
  const from = sp.from ?? "";
  const to = sp.to ?? "";
  const view = sp.view === "calendario" ? "calendario" : "lista";

  const fromTs = /^\d{4}-\d{2}-\d{2}$/.test(from) ? zonedDateTime(from) : null;
  const toTs = /^\d{4}-\d{2}-\d{2}$/.test(to) ? addDays(zonedDateTime(to), 1) : null;
  const appointments = await sql`
    SELECT a.*, s.name AS service_name, s.duration_min, s.price_ars, c.name AS ficha_name, c.email AS ficha_email
    FROM appointments a JOIN services s ON s.id = a.service_id
    LEFT JOIN customers c ON c.id = a.customer_id
    WHERE (${status} = '' OR a.status = ${status})
      AND (${fromTs}::timestamptz IS NULL OR a.starts_at >= ${fromTs})
      AND (${toTs}::timestamptz IS NULL OR a.starts_at < ${toTs})
    ORDER BY a.starts_at DESC
    LIMIT 200`;

  const nowTz = new TZDate(new Date(), TIMEZONE);
  const weekStart = sp.week
    ? zonedDateTime(sp.week)
    : startOfDay(nowTz);
  const weekEnd = addDays(weekStart, 7);
  const weekAppointments = view === "calendario"
    ? await sql`
        SELECT a.*, s.name AS service_name FROM appointments a JOIN services s ON s.id = a.service_id
        WHERE a.starts_at >= ${weekStart} AND a.starts_at < ${weekEnd} AND a.status IN ('pending','confirmed')
        ORDER BY a.starts_at`
    : [];
  const weekExceptions = view === "calendario"
    ? await sql`
        SELECT to_char(date, 'YYYY-MM-DD') AS day, to_char(start_time, 'HH24:MI') AS start_hm,
               to_char(end_time, 'HH24:MI') AS end_hm, type, note
        FROM availability_exceptions
        WHERE date >= ${format(weekStart, "yyyy-MM-dd")} AND date < ${format(weekEnd, "yyyy-MM-dd")}
        ORDER BY date, start_time NULLS FIRST`
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-2xl text-purple-700 font-semibold">Turnos</h1>
        <div className="ml-auto flex flex-wrap items-center gap-4 text-sm">
          <div role="group" aria-label="Vista de turnos" className="inline-flex rounded-full border border-lilac-300 bg-white p-0.5">
            <a href={`/admin/turnos?status=${status}`} aria-current={view === "lista" ? "page" : undefined} className={`px-3 py-1 rounded-full ${view === "lista" ? "bg-purple-700 text-white" : "text-ink hover:bg-lilac-100"}`}>Lista</a>
            <a href="/admin/turnos?view=calendario" aria-current={view === "calendario" ? "page" : undefined} className={`px-3 py-1 rounded-full ${view === "calendario" ? "bg-purple-700 text-white" : "text-ink hover:bg-lilac-100"}`}>Calendario</a>
          </div>
          <a href="/admin/turnos/nuevo" className="px-4 py-1.5 rounded-full bg-teal-500 text-ink font-medium hover:opacity-90">+ Nuevo turno</a>
        </div>
      </div>

      {sp.creado && <p className="rounded-xl bg-teal-300/40 px-4 py-2 text-sm">Turno creado y confirmado.</p>}

      {view === "lista" && (
        <>
          <form method="get" className="flex flex-wrap gap-3 items-end text-sm bg-white rounded-xl border border-lilac-100 p-4">
            <div>
              <label htmlFor="f-status" className="block text-xs text-ink/70 mb-1">Estado</label>
              <select id="f-status" name="status" defaultValue={status} className="rounded-lg border border-lilac-300 px-2 py-1.5">
                <option value="">Todos</option>
                {Object.entries(statusLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="f-from" className="block text-xs text-ink/70 mb-1">Desde</label>
              <input id="f-from" type="date" name="from" defaultValue={from} className="rounded-lg border border-lilac-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="f-to" className="block text-xs text-ink/70 mb-1">Hasta</label>
              <input id="f-to" type="date" name="to" defaultValue={to} className="rounded-lg border border-lilac-300 px-2 py-1.5" />
            </div>
            <button type="submit" className="px-4 py-1.5 rounded-full bg-purple-700 text-white">Filtrar</button>
          </form>

          {appointments.length === 0 && <p className="text-ink/70">No hay turnos con esos filtros.</p>}
          <ul className="space-y-3">
            {appointments.map((a) => (
              <li key={a.id} className="bg-white rounded-xl border border-lilac-100 p-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusColors[a.status]}`}>
                    {statusLabels[a.status]}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium">{a.customer_name} · {a.service_name}</p>
                    <p className="text-sm text-ink/70">
                      {formatDateEs(a.starts_at)} · {formatTimeEs(a.starts_at)} hs · {formatARS(a.price_ars)}
                    </p>
                    <p className="text-sm text-ink/70">{a.customer_phone} · {a.customer_email}</p>
                    {a.notes && <p className="text-sm text-ink/60 mt-1">Notas: {a.notes}</p>}
                    {a.rejection_reason && <p className="text-sm text-red-700 mt-1">Motivo: {a.rejection_reason}</p>}
                    {a.status === "cancelled" && a.cancelled_by === "customer" && (
                      <p className="text-xs mt-1 px-2 py-0.5 rounded-full bg-gold/20 text-ink/80 inline-block">Cancelado por la clienta</p>
                    )}
                    {a.ficha_name && (() => {
                      const norm = (v: string | null) => (v ?? "").trim().toLowerCase();
                      const difiere = norm(a.customer_name) !== norm(a.ficha_name) || norm(a.customer_email) !== norm(a.ficha_email);
                      return difiere ? (
                        <p className="text-xs mt-1 px-2 py-0.5 rounded-full bg-gold/20 text-ink/80 inline-block">
                          Datos distintos a la ficha de {a.ficha_name}
                        </p>
                      ) : null;
                    })()}
                    {a.status === "pending" && a.previous_starts_at && (
                      <p className="text-xs mt-1 px-2 py-0.5 rounded-full bg-lilac-100 text-purple-700 inline-block">
                        Reprogramado por la clienta (antes: {formatDateEs(a.previous_starts_at)} {formatTimeEs(a.previous_starts_at)} hs)
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {a.status === "pending" && (
                    <>
                      <form action={updateAppointmentStatus}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="action" value="confirm" />
                        <button className="px-4 py-1.5 rounded-full bg-teal-500 text-white text-sm">Aprobar</button>
                      </form>
                      <form action={updateAppointmentStatus} className="flex gap-1">
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="action" value="reject" />
                        <input name="reason" placeholder="Motivo (opcional)" aria-label="Motivo del rechazo"
                          className="rounded-lg border border-lilac-300 px-2 py-1 text-sm w-36" />
                        <ConfirmSubmitButton
                          message={`¿Rechazar el turno de ${a.customer_name} (${a.service_name}) del ${formatDateEs(a.starts_at)} a las ${formatTimeEs(a.starts_at)} hs? No se puede deshacer.`}
                          className="px-4 py-1.5 rounded-full bg-red-600 text-white text-sm"
                        >Rechazar</ConfirmSubmitButton>
                      </form>
                    </>
                  )}
                  {(a.status === "pending" || a.status === "confirmed") && (
                    <form action={updateAppointmentStatus}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="action" value="cancel" />
                      <ConfirmSubmitButton
                        message={`¿Cancelar el turno de ${a.customer_name} (${a.service_name}) del ${formatDateEs(a.starts_at)} a las ${formatTimeEs(a.starts_at)} hs? Si estaba confirmado, se elimina el evento del calendario y se avisa a la clienta. No se puede deshacer.`}
                        className="px-4 py-1.5 rounded-full border border-ink/30 text-sm"
                      >Cancelar</ConfirmSubmitButton>
                    </form>
                  )}
                  <a
                    href={`https://wa.me/${whatsappNumber(a.customer_phone) ?? ""}?text=${encodeURIComponent(
                      `Hola ${a.customer_name}! Te escribo de GM Nails Studio por tu turno del ${formatDateEs(a.starts_at)} a las ${formatTimeEs(a.starts_at)} hs.`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-1.5 rounded-full border border-teal-500 text-teal-500 text-sm"
                  >
                    WhatsApp
                  </a>
                  {(a.status === "pending" || a.status === "confirmed") && (
                    <a
                      href={`https://wa.me/${whatsappNumber(a.customer_phone) ?? ""}?text=${encodeURIComponent(
                        `Hola ${a.customer_name}! Te paso el enlace para ver, modificar o cancelar tu turno de ${a.service_name} del ${formatDateEs(a.starts_at)} a las ${formatTimeEs(a.starts_at)} hs: ${siteBaseUrl()}/turno/${a.manage_token}  (se puede modificar o cancelar hasta 24 hs antes). — GM Nails Studio`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-1.5 rounded-full border border-purple-700 text-purple-700 text-sm"
                    >
                      Enviar enlace
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {view === "calendario" && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-sm">
            <a className="px-3 py-1 rounded-full border border-lilac-300" href={`/admin/turnos?view=calendario&week=${format(addDays(weekStart, -7), "yyyy-MM-dd")}`}>← Semana anterior</a>
            <span className="font-medium">
              Semana del {formatDateEs(weekStart)}
            </span>
            <a className="px-3 py-1 rounded-full border border-lilac-300" href={`/admin/turnos?view=calendario&week=${format(addDays(weekStart, 7), "yyyy-MM-dd")}`}>Semana siguiente →</a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
            {Array.from({ length: 7 }).map((_, i) => {
              const day = addDays(weekStart, i);
              const dayStr = format(day, "yyyy-MM-dd");
              const items = weekAppointments.filter((a) => {
                const t = new TZDate(new Date(a.starts_at), TIMEZONE);
                return format(t, "yyyy-MM-dd") === dayStr;
              });
              const dayExceptions = weekExceptions.filter((ex) => ex.day === dayStr);
              const fullDayBlock = dayExceptions.some((ex) => ex.type === "block" && !ex.start_hm);
              return (
                <div key={i} className={`rounded-xl border p-2 min-h-24 ${dayExceptions.length ? "bg-ink/10 border-ink/20" : "bg-white border-lilac-100"}`}>
                  <p className="text-xs font-medium text-purple-700 capitalize">
                    {dayNames[day.getDay()]} {day.getDate()}
                  </p>
                  {dayExceptions.length > 0 && (
                    <ul className="mt-1 space-y-1">
                      {dayExceptions.map((ex, k) => (
                        <li key={k} className="text-xs rounded-lg px-1.5 py-1 bg-ink/15 text-ink/80">
                          <span className="font-medium">
                            {ex.type === "block" ? (fullDayBlock && !ex.start_hm ? "Día bloqueado" : "Bloqueo") : "Horario extra"}
                          </span>
                          {ex.start_hm && ex.end_hm ? ` ${ex.start_hm}–${ex.end_hm}` : ""}
                          {ex.note ? ` · ${ex.note}` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                  <ul className="mt-1 space-y-1">
                    {items.map((a) => (
                      <li key={a.id} className={`text-xs rounded-lg px-1.5 py-1 ${a.status === "pending" ? "bg-gold/20" : "bg-teal-300/40"}`}>
                        {formatTimeEs(a.starts_at)} {a.customer_name}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
