import { sql } from "@/lib/db";
import NuevoTurnoForm from "./NuevoTurnoForm";
import { createAdminAppointment } from "./actions";

export const dynamic = "force-dynamic";

export default async function NuevoTurnoPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const services = await sql`
    SELECT id, name, duration_min, price_ars FROM services WHERE active ORDER BY sort_order, id`;

  let initialCustomer = null;
  const cid = Number(sp.customerId);
  if (Number.isInteger(cid) && cid > 0) {
    const rows = await sql`SELECT id, name, phone, email FROM customers WHERE id = ${cid}`;
    initialCustomer = rows[0] ?? null;
  }

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl text-purple-700 font-semibold">Nuevo turno</h1>
      <p className="text-sm text-ink/70">El turno queda <strong>confirmado</strong> directamente.</p>
      {sp.error && <p className="rounded-xl bg-red-100 text-red-800 px-4 py-2 text-sm">{sp.error}</p>}
      <NuevoTurnoForm services={services as never} initialCustomer={initialCustomer as never} action={createAdminAppointment} />
    </div>
  );
}
