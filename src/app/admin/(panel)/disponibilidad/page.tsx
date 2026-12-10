import { sql } from "@/lib/db";
import { addWeeklyWindow, deleteWeeklyWindow, addException, deleteException } from "../actions";
import { format } from "date-fns";

export const dynamic = "force-dynamic";

const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export default async function DisponibilidadPage() {
  const [weekly, exceptions] = await Promise.all([
    sql`SELECT * FROM weekly_availability ORDER BY weekday, start_time`,
    sql`SELECT * FROM availability_exceptions WHERE date >= CURRENT_DATE - INTERVAL '30 days' ORDER BY date`,
  ]);

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-2xl text-purple-700 font-semibold">Disponibilidad</h1>

      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-3">Horario semanal</h2>
        <ul className="space-y-2 mb-5">
          {weekly.length === 0 && <li className="text-sm text-ink/70">Sin horarios cargados: no se pueden reservar turnos.</li>}
          {weekly.map((w) => (
            <li key={w.id} className="flex items-center gap-3 text-sm">
              <span className="w-24 font-medium">{dayNames[w.weekday]}</span>
              <span>{String(w.start_time).slice(0, 5)} a {String(w.end_time).slice(0, 5)}</span>
              <form action={deleteWeeklyWindow} className="ml-auto">
                <input type="hidden" name="id" value={w.id} />
                <button className="text-red-700 text-xs underline">Eliminar</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addWeeklyWindow} className="flex flex-wrap gap-2 items-end text-sm">
          <div>
            <label htmlFor="av-weekday" className="block text-xs text-ink/70 mb-1">Día</label>
            <select id="av-weekday" name="weekday" className="rounded-lg border border-lilac-300 px-2 py-1.5">
              {dayNames.map((d, i) => <option key={i} value={i}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="av-start" className="block text-xs text-ink/70 mb-1">Desde</label>
            <input id="av-start" type="time" name="start_time" required className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="av-end" className="block text-xs text-ink/70 mb-1">Hasta</label>
            <input id="av-end" type="time" name="end_time" required className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <button className="px-4 py-1.5 rounded-full bg-purple-700 text-white">Agregar franja</button>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-1">Excepciones</h2>
        <p className="text-sm text-ink/70 mb-4">
          Bloqueá un día completo o un rango horario, o agregá un horario extra para una fecha puntual.
        </p>
        <ul className="space-y-2 mb-5">
          {exceptions.length === 0 && <li className="text-sm text-ink/70">No hay excepciones cargadas.</li>}
          {exceptions.map((ex) => (
            <li key={ex.id} className="flex flex-wrap items-center gap-3 text-sm">
              <span className={`px-2 py-0.5 rounded-full text-xs ${ex.type === "block" ? "bg-red-100 text-red-800" : "bg-teal-300/40"}`}>
                {ex.type === "block" ? "Bloqueo" : "Extra"}
              </span>
              <span>{format(new Date(ex.date), "dd/MM/yyyy")}</span>
              <span>{ex.start_time ? `${String(ex.start_time).slice(0, 5)} a ${String(ex.end_time).slice(0, 5)}` : "día completo"}</span>
              {ex.note && <span className="text-ink/60">{ex.note}</span>}
              <form action={deleteException} className="ml-auto">
                <input type="hidden" name="id" value={ex.id} />
                <button className="text-red-700 text-xs underline">Eliminar</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addException} className="flex flex-wrap gap-2 items-end text-sm">
          <div>
            <label htmlFor="ex-date" className="block text-xs text-ink/70 mb-1">Fecha</label>
            <input id="ex-date" type="date" name="date" required className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="ex-type" className="block text-xs text-ink/70 mb-1">Tipo</label>
            <select id="ex-type" name="type" className="rounded-lg border border-lilac-300 px-2 py-1.5">
              <option value="block">Bloquear</option>
              <option value="extra">Horario extra</option>
            </select>
          </div>
          <div>
            <label htmlFor="ex-start" className="block text-xs text-ink/70 mb-1">Desde (opcional)</label>
            <input id="ex-start" type="time" name="start_time" className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="ex-end" className="block text-xs text-ink/70 mb-1">Hasta (opcional)</label>
            <input id="ex-end" type="time" name="end_time" className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="ex-note" className="block text-xs text-ink/70 mb-1">Nota</label>
            <input id="ex-note" type="text" name="note" maxLength={200} className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <button className="px-4 py-1.5 rounded-full bg-purple-700 text-white">Agregar</button>
        </form>
      </section>
    </div>
  );
}
