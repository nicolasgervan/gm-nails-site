import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { whatsappNumber } from "@/lib/whatsapp";
import { formatDateEs, formatTimeEs, formatARS } from "@/lib/format";
import ConfirmSubmitButton from "@/components/ConfirmSubmitButton";
import CustomerForm from "../CustomerForm";
import { updateCustomer, deleteCustomer } from "../actions";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  rejected: "Rechazado",
  cancelled: "Cancelado",
};

export default async function ClientaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; guardada?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) notFound();

  const rows = await sql`SELECT * FROM customers WHERE id = ${numId}`;
  if (!rows.length) notFound();
  const c = rows[0];

  const history = await sql`
    SELECT a.id, a.status, a.starts_at, s.name AS service_name, s.price_ars
    FROM appointments a JOIN services s ON s.id = a.service_id
    WHERE a.customer_id = ${numId}
    ORDER BY a.starts_at DESC
    LIMIT 100`;
  const upcoming = await sql`
    SELECT count(*)::int AS n FROM appointments
    WHERE customer_id = ${numId} AND status IN ('pending','confirmed') AND starts_at > now()`;
  const upcomingCount = upcoming[0]?.n ?? 0;

  const birthday = c.birthday ? String(c.birthday instanceof Date ? c.birthday.toISOString().slice(0, 10) : c.birthday).slice(0, 10) : "";
  const [, bMes, bDia] = birthday ? birthday.split("-") : [];

  const deleteMsg = `¿Eliminar la ficha de ${c.name}? Es definitivo: la ficha se borra para siempre. Sus turnos NO se borran ni se cancelan: quedan en el historial con los datos que tenían cargados.${
    upcomingCount > 0 ? ` ATENCIÓN: tiene ${upcomingCount} turno${upcomingCount === 1 ? "" : "s"} próximo${upcomingCount === 1 ? "" : "s"} pendiente${upcomingCount === 1 ? "" : "s"} o confirmado${upcomingCount === 1 ? "" : "s"}: sus turnos no se cancelan.` : ""
  }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-2xl text-purple-700 font-semibold">{c.name}</h1>
        {birthday && <span className="text-sm text-ink/60">🎂 {bDia}/{bMes}</span>}
        <div className="ml-auto flex flex-wrap gap-2 text-sm">
          <Link href={`/admin/turnos/nuevo?customerId=${c.id}`} className="px-4 py-1.5 rounded-full bg-purple-700 text-white">Nuevo turno</Link>
          <a href={`https://wa.me/${whatsappNumber(c.phone) ?? ""}`} target="_blank" rel="noopener noreferrer"
            className="px-4 py-1.5 rounded-full border border-teal-500 text-teal-500">WhatsApp</a>
        </div>
      </div>

      {sp.error && <p className="rounded-xl bg-red-100 text-red-800 px-4 py-2 text-sm">{sp.error}</p>}
      {sp.guardada && <p className="rounded-xl bg-teal-300/40 px-4 py-2 text-sm">Cambios guardados.</p>}

      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-4">Datos de la ficha</h2>
        <CustomerForm action={updateCustomer} customer={{ ...c, id: c.id } as never} submitLabel="Guardar cambios" />
        <form action={deleteCustomer} className="mt-4">
          <input type="hidden" name="id" value={c.id} />
          <ConfirmSubmitButton message={deleteMsg} className="px-4 py-1.5 rounded-full border border-red-600 text-red-700 text-sm">
            Eliminar clienta
          </ConfirmSubmitButton>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-4">Historial de turnos</h2>
        {history.length === 0 && <p className="text-ink/70 text-sm">Todavía no tiene turnos.</p>}
        <ul className="space-y-2 text-sm">
          {history.map((a) => (
            <li key={a.id} className="flex flex-wrap gap-x-3 items-baseline border-b border-lilac-100 pb-2">
              <span className="font-medium">{a.service_name}</span>
              <span className="text-ink/70">{formatDateEs(a.starts_at)} · {formatTimeEs(a.starts_at)} hs</span>
              <span className="text-ink/60">{formatARS(a.price_ars)}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-lilac-100 text-purple-700">{statusLabels[a.status] ?? a.status}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
