import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { isValidManageToken, canManage } from "@/lib/manage";
import { getNumberSetting, getContactSettings } from "@/lib/settings";
import { formatDateEs, formatTimeEs } from "@/lib/format";
import ManageActions from "@/components/ManageActions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tu turno · GM Nails Studio",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const estadoLabels: Record<string, string> = {
  pending: "Pendiente de confirmación",
  confirmed: "Confirmado",
  cancelled: "Cancelado",
  rejected: "Rechazado",
};

export default async function TurnoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isValidManageToken(token)) notFound();

  const rows = await sql`
    SELECT a.id, a.service_id, a.status, a.starts_at, a.customer_name, s.name AS service_name
    FROM appointments a JOIN services s ON s.id = a.service_id
    WHERE a.manage_token = ${token}`;
  if (!rows.length) notFound();
  const a = rows[0];

  const cutoffHours = await getNumberSetting("manage_cutoff_hours", 24);
  const activo = a.status === "pending" || a.status === "confirmed";
  const enPlazo = activo && canManage(a.starts_at, new Date(), cutoffHours);
  const settings = enPlazo ? null : await getContactSettings();

  return (
    <main className="bg-lilac-50 min-h-screen px-4 py-16">
      <div className="max-w-2xl mx-auto">
        <h1 className="font-serif text-3xl text-ink font-semibold text-center">Tu turno</h1>
        <div className="gold-rule my-5" aria-hidden="true" />
        <div className="rounded-2xl border border-lilac-100 bg-white p-8 text-center">
          <p className="font-serif text-2xl text-purple-700 font-semibold">{a.service_name}</p>
          <p className="mt-2 text-lg">
            {formatDateEs(a.starts_at)} · {formatTimeEs(a.starts_at)} hs
          </p>
          <p className="mt-1 text-sm text-ink/70">
            Estado: <strong>{estadoLabels[a.status] ?? a.status}</strong>
          </p>

          {enPlazo && (
            <>
              <p className="mt-4 text-sm text-ink/70">
                Si reprogramás un turno confirmado, queda pendiente hasta que lo confirmemos de nuevo.
              </p>
              <ManageActions serviceId={a.service_id} token={token} />
            </>
          )}

          {activo && !enPlazo && (
            <p className="mt-4 text-ink/80">
              Ya pasó el plazo para modificarlo por acá (hasta {cutoffHours} hs antes).{" "}
              <a href={settings!.whatsapp_link} target="_blank" rel="noopener noreferrer" className="text-purple-700 underline">
                Escribinos por WhatsApp
              </a>
              .
            </p>
          )}

          {!activo && (
            <p className="mt-4">
              <Link href="/#turnos" className="inline-block px-6 py-2 rounded-full bg-purple-700 text-white font-medium hover:bg-purple-500 transition-colors">
                Reservar un nuevo turno
              </Link>
            </p>
          )}
        </div>
        <p className="mt-8 text-center">
          <Link href="/" className="text-purple-700 underline hover:text-purple-500 transition-colors">
            Volver al inicio
          </Link>
        </p>
      </div>
    </main>
  );
}
