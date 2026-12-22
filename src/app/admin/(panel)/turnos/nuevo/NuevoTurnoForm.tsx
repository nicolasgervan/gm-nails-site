"use client";

import { useEffect, useState } from "react";
import { formatARS } from "@/lib/format";

type Service = { id: number; name: string; duration_min: number; price_ars: number | null };
type CustomerHit = { id: number; name: string; phone: string; email: string | null };

export default function NuevoTurnoForm({
  services,
  initialCustomer,
  action,
}: {
  services: Service[];
  initialCustomer: CustomerHit | null;
  action: (formData: FormData) => Promise<void>;
}) {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [customer, setCustomer] = useState<CustomerHit | null>(initialCustomer);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CustomerHit[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [override, setOverride] = useState(false);
  const [notify, setNotify] = useState(true);
  const [newEmail, setNewEmail] = useState("");

  // búsqueda en vivo de clientas
  useEffect(() => {
    if (mode !== "existing" || query.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/customers?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) setResults(await res.json());
      } catch { /* silencio: la búsqueda se reintenta al tipear */ }
    }, 250);
    return () => clearTimeout(t);
  }, [query, mode]);

  // slots disponibles como en el sitio público
  useEffect(() => {
    setSlots(null);
    if (override || !serviceId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    let cancelled = false;
    fetch(`/api/availability?serviceId=${serviceId}&date=${date}`)
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) setSlots(data.slots ?? []);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [serviceId, date, override]);

  const emailActual = mode === "existing" ? customer?.email ?? null : (newEmail.trim() || null);
  const sinEmail = !emailActual;

  let enPasado = false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time)) {
    enPasado = new Date(`${date}T${time}:00-03:00`).getTime() < Date.now();
  }

  return (
    <form action={action} className="space-y-5 text-sm">
      {/* Clienta */}
      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-3">Clienta</h2>
        {mode === "existing" && (
          <div>
            {customer ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-medium">{customer.name} <span className="text-ink/60 font-normal">· {customer.phone}{customer.email ? ` · ${customer.email}` : ""}</span></p>
                <input type="hidden" name="customerId" value={customer.id} />
                <button type="button" onClick={() => { setCustomer(null); setQuery(""); }}
                  className="px-3 py-1 rounded-full border border-lilac-300 text-xs">Cambiar</button>
              </div>
            ) : (
              <div>
                <label htmlFor="nt-q" className="block text-xs text-ink/70 mb-1">Buscar por nombre, teléfono, email o Instagram</label>
                <div className="flex items-center gap-2 max-w-md">
                  <input id="nt-q" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off"
                    className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
                  {query && (
                    <button type="button" aria-label="Limpiar búsqueda" onClick={() => { setQuery(""); setResults([]); }}
                      className="shrink-0 px-3 py-1 rounded-full border border-lilac-300 text-xs hover:bg-lilac-100">Limpiar</button>
                  )}
                </div>
                {results.length > 0 && (
                  <ul className="mt-1 max-w-md rounded-lg border border-lilac-300 bg-white divide-y divide-lilac-100">
                    {results.map((r) => (
                      <li key={r.id}>
                        <button type="button" onClick={() => { setCustomer(r); setResults([]); }}
                          className="w-full text-left px-3 py-2 hover:bg-lilac-100">
                          {r.name} <span className="text-ink/60">· {r.phone}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={() => { setMode("new"); setCustomer(null); }}
                  className="block mt-3 px-3 py-1 rounded-full border border-purple-700 text-purple-700 text-xs">Cargar clienta nueva</button>
              </div>
            )}
          </div>
        )}
        {mode === "new" && (
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 flex items-center gap-3">
              <p className="text-xs text-ink/70">Si el teléfono ya está en la agenda se reutiliza esa ficha sin pisarle los datos.</p>
              <button type="button" onClick={() => setMode("existing")}
                className="ml-auto px-3 py-1 rounded-full border border-lilac-300 text-xs whitespace-nowrap">Buscar existente</button>
            </div>
            <div>
              <label htmlFor="nt-name" className="block text-xs text-ink/70 mb-1">Nombre</label>
              <input id="nt-name" name="name" required={mode === "new"} maxLength={100}
                className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="nt-phone" className="block text-xs text-ink/70 mb-1">Teléfono (WhatsApp)</label>
              <input id="nt-phone" name="phone" required={mode === "new"} maxLength={25}
                className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="nt-email" className="block text-xs text-ink/70 mb-1">Email (opcional)</label>
              <input id="nt-email" name="email" type="email" maxLength={150} value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="nt-instagram" className="block text-xs text-ink/70 mb-1">Instagram (opcional)</label>
              <input id="nt-instagram" name="instagram" maxLength={200} placeholder="@usuario"
                className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
            </div>
            <div>
              <label htmlFor="nt-birthday" className="block text-xs text-ink/70 mb-1">Cumpleaños (opcional)</label>
              <input id="nt-birthday" name="birthday" type="date"
                className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
            </div>
          </div>
        )}
      </section>

      {/* Turno */}
      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-3">Turno</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="nt-service" className="block text-xs text-ink/70 mb-1">Servicio</label>
            <select id="nt-service" name="serviceId" required value={serviceId}
              onChange={(e) => { setServiceId(e.target.value); setTime(""); }}
              className="w-full rounded-lg border border-lilac-300 px-2 py-1.5 bg-white">
              <option value="">Elegí un servicio…</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>{s.name} · {s.duration_min} min · {formatARS(s.price_ars)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="nt-date" className="block text-xs text-ink/70 mb-1">Fecha</label>
            <input id="nt-date" name="date" type="date" required value={date}
              onChange={(e) => { setDate(e.target.value); setTime(""); }}
              className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
        </div>

        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" name="override" checked={override}
            onChange={(e) => { setOverride(e.target.checked); setTime(""); }} />
          Permitir fuera del horario (saltea disponibilidad semanal, excepciones y aviso mínimo; nunca superpone otro turno)
        </label>

        <input type="hidden" name="time" value={time} />
        {!override && serviceId && date && (
          <div className="mt-3">
            <p className="text-xs text-ink/70 mb-1">Horarios disponibles</p>
            {slots === null && <p className="text-ink/60">Cargando…</p>}
            {slots !== null && slots.length === 0 && <p className="text-ink/60">No hay horarios disponibles ese día.</p>}
            {slots && slots.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {slots.map((s) => (
                  <button key={s} type="button" onClick={() => setTime(s)} aria-pressed={time === s}
                    className={`px-3 py-1.5 rounded-full border text-sm ${time === s ? "bg-purple-700 text-white border-purple-700" : "border-lilac-300 hover:border-purple-500"}`}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {override && (
          <div className="mt-3 max-w-40">
            <label htmlFor="nt-time-free" className="block text-xs text-ink/70 mb-1">Hora</label>
            <input id="nt-time-free" type="time" value={time} onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
        )}

        <div className="mt-3">
          <label htmlFor="nt-notes" className="block text-xs text-ink/70 mb-1">Notas (opcional)</label>
          <textarea id="nt-notes" name="notes" rows={2} maxLength={500}
            className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
        </div>

        <label className={`mt-3 flex items-center gap-2 text-sm ${sinEmail ? "text-ink/50" : ""}`}>
          <input type="checkbox" name="notify" checked={notify && !sinEmail} disabled={sinEmail}
            onChange={(e) => setNotify(e.target.checked)} />
          Avisar a la clienta (mail e invitación de calendario)
        </label>
        {sinEmail && <p className="mt-1 text-xs text-ink/60">La clienta no tiene email cargado: no se puede avisar. El evento igual se crea en tu calendario.</p>}
        {enPasado && <p className="mt-1 text-xs text-gold bg-gold/10 rounded-lg px-2 py-1 inline-block">Ese horario ya pasó: no se enviará mail ni se creará evento de calendario.</p>}

        <div className="mt-4">
          <button disabled={!time || (!customer && mode === "existing")}
            className="px-5 py-2 rounded-full bg-purple-700 text-white disabled:opacity-50">
            Crear turno confirmado
          </button>
        </div>
      </section>
    </form>
  );
}
