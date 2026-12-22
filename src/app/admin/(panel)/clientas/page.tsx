import Link from "next/link";
import { sql } from "@/lib/db";
import { whatsappNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

function birthdayShort(b: string | Date | null): string {
  if (!b) return "";
  const s = b instanceof Date ? b.toISOString().slice(0, 10) : String(b).slice(0, 10);
  const [, m, d] = s.split("-");
  return `${d}/${m}`;
}

export default async function ClientasPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; creada?: string; eliminada?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const like = `%${q}%`;
  const customers = await sql`
    SELECT c.id, c.name, c.phone, c.email, c.instagram, c.birthday,
      (SELECT count(*)::int FROM appointments a WHERE a.customer_id = c.id) AS turnos,
      (SELECT max(a.starts_at) FROM appointments a WHERE a.customer_id = c.id AND a.starts_at < now() AND a.status IN ('confirmed','pending')) AS ultima_visita
    FROM customers c
    WHERE (${q} = '' OR c.name ILIKE ${like} OR c.phone ILIKE ${like} OR c.email ILIKE ${like} OR c.instagram ILIKE ${like})
    ORDER BY c.name
    LIMIT 200`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-2xl text-purple-700 font-semibold">Clientas</h1>
        <div className="ml-auto">
          <Link href="/admin/clientas/nueva" className="px-4 py-1.5 rounded-full bg-purple-700 text-white text-sm">Nueva clienta</Link>
        </div>
      </div>

      {sp.creada && <p className="rounded-xl bg-teal-300/40 px-4 py-2 text-sm">Clienta creada.</p>}
      {sp.eliminada && <p className="rounded-xl bg-teal-300/40 px-4 py-2 text-sm">Clienta eliminada.</p>}

      <form method="get" className="flex gap-2 items-end text-sm bg-white rounded-xl border border-lilac-100 p-4">
        <div className="flex-1 min-w-40">
          <label htmlFor="q" className="block text-xs text-ink/70 mb-1">Buscar por nombre, teléfono, email o Instagram</label>
          <input id="q" name="q" defaultValue={q} className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
        </div>
        <button type="submit" className="px-4 py-1.5 rounded-full bg-purple-700 text-white">Buscar</button>
        {q && (
          <Link href="/admin/clientas" className="px-4 py-1.5 rounded-full border border-lilac-300 text-ink hover:bg-lilac-100">Limpiar</Link>
        )}
      </form>

      {customers.length === 0 && <p className="text-ink/70">No hay clientas{q ? " con esa búsqueda" : " cargadas todavía"}.</p>}
      <ul className="space-y-3">
        {customers.map((c) => (
          <li key={c.id} className="bg-white rounded-xl border border-lilac-100 p-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  <Link href={`/admin/clientas/${c.id}`} className="text-purple-700 hover:underline">{c.name}</Link>
                  {c.birthday && <span className="ml-2 text-xs text-ink/60">🎂 {birthdayShort(c.birthday)}</span>}
                </p>
                <p className="text-sm text-ink/70">
                  {c.phone}{c.email ? ` · ${c.email}` : ""}{c.instagram ? ` · @${c.instagram}` : ""}
                </p>
                <p className="text-sm text-ink/60">
                  {c.turnos} turno{c.turnos === 1 ? "" : "s"}
                  {c.ultima_visita ? ` · última visita ${new Date(c.ultima_visita).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <a
                  href={`https://wa.me/${whatsappNumber(c.phone) ?? ""}`}
                  target="_blank" rel="noopener noreferrer"
                  className="px-4 py-1.5 rounded-full border border-teal-500 text-teal-500 text-sm"
                >WhatsApp</a>
                <Link href={`/admin/clientas/${c.id}`} className="px-4 py-1.5 rounded-full border border-lilac-300 text-sm">Ver</Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
