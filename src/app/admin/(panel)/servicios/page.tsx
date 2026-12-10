import { sql } from "@/lib/db";
import { saveService, deleteService } from "../actions";
import { formatARS } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ServiciosPage() {
  const services = await sql`SELECT * FROM services ORDER BY sort_order, id`;

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl text-purple-700 font-semibold">Servicios</h1>

      <ul className="space-y-3">
        {services.map((s) => (
          <li key={s.id} className="bg-white rounded-xl border border-lilac-100 p-4">
            <details>
              <summary className="cursor-pointer flex flex-wrap items-center gap-3">
                <span className="font-medium">{s.name}</span>
                <span className="text-sm text-ink/70">{s.duration_min} min · {formatARS(s.price_ars)}</span>
                {!s.active && <span className="text-xs px-2 py-0.5 rounded-full bg-ink/10">Inactivo</span>}
                <span className="ml-auto text-xs text-purple-700">Editar</span>
              </summary>
              <ServiceForm service={s} />
            </details>
          </li>
        ))}
      </ul>

      <section className="bg-white rounded-xl border border-lilac-100 p-4">
        <h2 className="font-medium text-lg mb-3">Nuevo servicio</h2>
        <ServiceForm />
      </section>
    </div>
  );
}

function ServiceForm({ service }: { service?: Record<string, unknown> }) {
  return (
    <form action={saveService} className="grid sm:grid-cols-2 gap-3 mt-4 text-sm">
      {service && <input type="hidden" name="id" value={Number(service.id)} />}
      <div>
        <label className="block text-xs text-ink/70 mb-1" htmlFor={`n-${service?.id ?? "new"}`}>Nombre</label>
        <input id={`n-${service?.id ?? "new"}`} name="name" required maxLength={100} defaultValue={String(service?.name ?? "")}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div>
        <label className="block text-xs text-ink/70 mb-1" htmlFor={`d-${service?.id ?? "new"}`}>Duración (min)</label>
        <input id={`d-${service?.id ?? "new"}`} name="duration_min" type="number" min={10} max={600} required defaultValue={Number(service?.duration_min ?? 60)}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div>
        <label className="block text-xs text-ink/70 mb-1" htmlFor={`p-${service?.id ?? "new"}`}>Precio ARS (vacío = consultar)</label>
        <input id={`p-${service?.id ?? "new"}`} name="price_ars" type="number" min={0} defaultValue={service?.price_ars != null ? Number(service.price_ars) : ""}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div>
        <label className="block text-xs text-ink/70 mb-1" htmlFor={`o-${service?.id ?? "new"}`}>Orden</label>
        <input id={`o-${service?.id ?? "new"}`} name="sort_order" type="number" defaultValue={Number(service?.sort_order ?? 0)}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div className="sm:col-span-2">
        <label className="block text-xs text-ink/70 mb-1" htmlFor={`desc-${service?.id ?? "new"}`}>Descripción</label>
        <textarea id={`desc-${service?.id ?? "new"}`} name="description" rows={2} maxLength={500} defaultValue={String(service?.description ?? "")}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="active" defaultChecked={service ? Boolean(service.active) : true} />
        Activo
      </label>
      <div className="flex gap-2 sm:justify-end">
        <button type="submit" className="px-4 py-1.5 rounded-full bg-purple-700 text-white">Guardar</button>
        {service && (
          <button formAction={deleteService} className="px-4 py-1.5 rounded-full border border-red-300 text-red-700">
            Eliminar
          </button>
        )}
      </div>
    </form>
  );
}
