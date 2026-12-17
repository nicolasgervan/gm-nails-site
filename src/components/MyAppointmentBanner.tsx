"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { STORAGE_KEY, parseStored, removeStored, type Stored } from "@/lib/myAppointments";

type Appt = {
  token: string;
  status: string;
  startsAt: string;
  serviceName: string;
};

function fechaHora(iso: string): { fecha: string; hora: string } {
  const d = new Date(iso);
  const fecha = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(d);
  const hora = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return { fecha, hora };
}

export default function MyAppointmentBanner() {
  const [appts, setAppts] = useState<Appt[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      let stored: Stored[] = [];
      try {
        stored = parseStored(localStorage.getItem(STORAGE_KEY));
      } catch {
        return;
      }
      if (!stored.length) {
        setReady(true);
        return;
      }
      const keep: Appt[] = [];
      const remove: string[] = [];
      let networkFailed = false;
      for (const e of stored.slice(0, 3)) {
        try {
          const res = await fetch(`/api/turno/${e.token}/status`);
          if (res.status === 404) {
            remove.push(e.token);
            continue;
          }
          if (!res.ok) {
            networkFailed = true;
            continue;
          }
          const data = await res.json();
          const activo = (data.status === "pending" || data.status === "confirmed") && new Date(data.startsAt).getTime() > Date.now();
          if (activo) {
            keep.push({ token: e.token, status: data.status, startsAt: data.startsAt, serviceName: data.serviceName });
          } else {
            remove.push(e.token);
          }
        } catch {
          networkFailed = true;
        }
      }
      if (cancelled) return;
      // errores de red: no borrar nada; limpiar solo cuando hubo respuesta clara
      if (!networkFailed || remove.length) {
        try {
          let list = parseStored(localStorage.getItem(STORAGE_KEY));
          for (const t of remove) list = removeStored(list, t);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch {
          // storage bloqueado: no pasa nada
        }
      }
      setAppts(keep);
      setReady(true);
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready || !appts.length) return null;

  return (
    <div className="mt-6 mx-auto max-w-md rounded-2xl border border-lilac-100 bg-white/80 p-4 text-left shadow-sm">
      <p className="font-serif text-lg text-purple-700 font-semibold text-center">Tenés un turno reservado</p>
      <ul className="mt-2 space-y-3">
        {appts.map((a) => {
          const { fecha, hora } = fechaHora(a.startsAt);
          return (
            <li key={a.token} className="text-sm text-center">
              <p className="font-medium text-ink">
                {a.serviceName} · {fecha} · {hora} hs
              </p>
              <p className="text-ink/70">
                {a.status === "confirmed" ? "confirmado" : "pendiente de confirmación"} ·{" "}
                <Link href={`/turno/${a.token}`} className="text-purple-700 underline hover:text-purple-500 transition-colors">
                  Ver, modificar o cancelar
                </Link>
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
