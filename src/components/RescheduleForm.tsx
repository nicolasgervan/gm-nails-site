"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const WEEKDAYS = ["D", "L", "M", "M", "J", "V", "S"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function RescheduleForm({ serviceId, token }: { serviceId: number; token: string }) {
  const now = new Date();
  const router = useRouter();
  const [month, setMonth] = useState(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`);
  const [days, setDays] = useState<Record<string, number> | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    void loadMonth(month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMonth(m: string) {
    setDays(null);
    const res = await fetch(`/api/availability?serviceId=${serviceId}&month=${m}&manageToken=${token}`);
    if (res.ok) setDays(await res.json());
  }

  async function pickMonth(m: string) {
    setMonth(m);
    setDate(null);
    setSlots(null);
    setTime(null);
    await loadMonth(m);
  }

  async function pickDate(d: string) {
    setDate(d);
    setSlots(null);
    setTime(null);
    const res = await fetch(`/api/availability?serviceId=${serviceId}&date=${d}&manageToken=${token}`);
    if (res.ok) {
      const data: { slots: string[] } = await res.json();
      setSlots(data.slots);
    }
  }

  async function confirm() {
    if (!date || !time) return;
    setStatus("sending");
    setErrorMsg("");
    try {
      const res = await fetch(`/api/turno/${token}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, time }),
      });
      if (res.ok) {
        setStatus("done");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error ?? "No pudimos reprogramar tu turno. Probá de nuevo.");
        setStatus("error");
      }
    } catch {
      setErrorMsg("Error de conexión. Probá de nuevo.");
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <p role="status" className="rounded-xl border border-teal-300 bg-teal-300/20 p-4 text-center font-medium text-teal-500">
        Listo, tu nuevo horario quedó pendiente de confirmación.
      </p>
    );
  }

  const [year, monthNum] = month.split("-").map(Number);
  const firstDay = new Date(year, monthNum - 1, 1).getDay();
  const daysInMonth = new Date(year, monthNum, 0).getDate();

  function shiftMonth(delta: number) {
    const d = new Date(year, monthNum - 1 + delta, 1);
    pickMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  }

  return (
    <div className="space-y-4 mt-4">
      <div className="max-w-sm mx-auto rounded-xl border border-lilac-100 p-4 bg-white">
        <div className="flex items-center justify-between mb-2">
          <button type="button" onClick={() => shiftMonth(-1)} aria-label="Mes anterior" className="p-2 text-purple-700">←</button>
          <span className="font-medium capitalize">{MONTHS[monthNum - 1]} {year}</span>
          <button type="button" onClick={() => shiftMonth(1)} aria-label="Mes siguiente" className="p-2 text-purple-700">→</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-ink/60 mb-1">
          {WEEKDAYS.map((d, i) => <span key={i}>{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: firstDay }).map((_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dstr = `${month}-${pad(day)}`;
            const available = days ? (days[dstr] ?? 0) > 0 : false;
            return (
              <button
                key={day}
                type="button"
                disabled={!available}
                onClick={() => pickDate(dstr)}
                aria-pressed={date === dstr}
                className={`aspect-square rounded-full text-sm transition-colors ${
                  date === dstr
                    ? "bg-purple-700 text-white"
                    : available
                      ? "bg-lilac-100 hover:bg-lilac-300 text-ink"
                      : "text-ink/25 cursor-not-allowed"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
        {!days && <p className="text-sm text-ink/60 mt-2 text-center">Cargando disponibilidad…</p>}
      </div>

      {date && (
        <div>
          {slots === null && <p className="text-sm text-ink/60 text-center">Cargando horarios…</p>}
          {slots !== null && slots.length === 0 && (
            <p className="text-sm text-ink/70 text-center">No quedan horarios libres ese día. Probá con otra fecha.</p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {slots?.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTime(t)}
                aria-pressed={time === t}
                className={`px-4 py-2 rounded-full text-sm border transition-colors ${
                  time === t
                    ? "bg-purple-700 text-white border-purple-700"
                    : "border-lilac-300 hover:border-purple-500"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {status === "error" && <p role="alert" className="text-sm text-red-700 text-center">{errorMsg}</p>}
      {date && time && (
        <div className="text-center">
          <button
            type="button"
            onClick={confirm}
            disabled={status === "sending"}
            className="px-6 py-2 rounded-full bg-purple-700 text-white font-medium hover:bg-purple-500 transition-colors disabled:opacity-60"
          >
            {status === "sending" ? "Guardando…" : "Confirmar nuevo horario"}
          </button>
        </div>
      )}
    </div>
  );
}
