"use client";

import { useEffect, useRef, useState } from "react";
import { STORAGE_KEY, parseStored, addStored } from "@/lib/myAppointments";
import { formatARS } from "@/lib/format";
import { cashPrice } from "@/lib/pricing";

type Service = {
  id: number;
  name: string;
  description: string;
  duration_min: number;
  price_ars: number | null;
};

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const WEEKDAYS = ["D", "L", "M", "M", "J", "V", "S"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

// Lleva la vista al paso que acaba de aparecer cuando quedó escondido más abajo de la pantalla
// (típico en celulares), para que quien reserva note que hay que seguir con el siguiente paso
function revealStep(el: HTMLElement | null) {
  if (!el) return;
  const top = el.getBoundingClientRect().top;
  if (top < 72 || top > window.innerHeight * 0.55) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  }
}

export default function BookingFlow({ services, policy, cashDiscountPercent = 0 }: { services: Service[]; policy: string; cashDiscountPercent?: number }) {
  const now = new Date();
  const [service, setService] = useState<Service | null>(null);
  const [month, setMonth] = useState(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`);
  const [days, setDays] = useState<Record<string, number> | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error" | "conflict">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [manageToken, setManageToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function loadMonth(m: string, svc: Service) {
    setDays(null);
    const res = await fetch(`/api/availability?serviceId=${svc.id}&month=${m}`);
    if (res.ok) setDays(await res.json());
  }

  async function pickMonth(m: string) {
    setMonth(m);
    setDate(null);
    setSlots(null);
    setTime(null);
    if (service) await loadMonth(m, service);
  }

  async function pickService(s: Service) {
    setService(s);
    setDate(null);
    setSlots(null);
    setTime(null);
    setStatus("idle");
    await loadMonth(month, s);
  }

  async function pickDate(d: string) {
    setDate(d);
    setSlots(null);
    setTime(null);
    if (!service) return;
    const res = await fetch(`/api/availability?serviceId=${service.id}&date=${d}`);
    if (res.ok) {
      const data: { slots: string[] } = await res.json();
      setSlots(data.slots);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!service || !date || !time) return;
    setStatus("sending");
    setErrorMsg("");
    const fd = new FormData(e.currentTarget);
    const body = {
      serviceId: service.id,
      date,
      time,
      customerName: fd.get("customerName"),
      customerPhone: fd.get("customerPhone"),
      customerEmail: fd.get("customerEmail"),
      notes: fd.get("notes") || "",
      acceptPolicy: fd.get("acceptPolicy") === "on",
      website: fd.get("website") || "",
    };
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 201) {
        const data = await res.json().catch(() => ({}));
        if (typeof data.manageToken === "string") {
          setManageToken(data.manageToken);
          try {
            const list = addStored(parseStored(localStorage.getItem(STORAGE_KEY)), data.manageToken, Date.now());
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
          } catch {
            // storage bloqueado: el enlace igual se muestra en la tarjeta
          }
        }
        setStatus("done");
      } else if (res.status === 409) {
        setStatus("conflict");
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error ?? "No pudimos enviar tu solicitud. Probá de nuevo.");
        setStatus("error");
      }
    } catch {
      setErrorMsg("Error de conexión. Probá de nuevo.");
      setStatus("error");
    }
  }

  const doneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status !== "done") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    doneRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    doneRef.current?.focus({ preventScroll: true });
  }, [status]);

  const calendarRef = useRef<HTMLElement>(null);
  const slotsRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (service) revealStep(calendarRef.current);
  }, [service]);
  useEffect(() => {
    if (date) revealStep(slotsRef.current);
  }, [date]);
  useEffect(() => {
    if (time) revealStep(formRef.current);
  }, [time]);

  if (status === "done") {
    const fecha = date
      ? new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${date}T12:00:00`))
      : "";
    return (
      <div ref={doneRef} tabIndex={-1} role="status" aria-live="polite" className="outline-none rounded-2xl border border-teal-300 bg-teal-300/20 p-8 text-center">
        <p className="font-script text-4xl text-purple-700 mb-3">¡Gracias!</p>
        <p className="text-lg font-medium">Tu solicitud fue enviada.</p>
        {service && date && time && (
          <p className="mt-2 font-medium text-purple-700">
            {service.name} · {fecha} · {time} hs
          </p>
        )}
        {cashDiscountPercent > 0 && (
          <p className="mt-2 text-sm text-teal-600 font-medium">
            Abonando en efectivo tenés {cashDiscountPercent}% de descuento.
          </p>
        )}
        <p className="mt-2 text-ink/80">
          Te confirmamos a la brevedad por WhatsApp o email. Cualquier duda, escribinos.
        </p>
        {manageToken && (
          <div className="mt-4 rounded-xl bg-white/60 p-4">
            <p className="text-sm text-ink/80">Guardá este enlace para modificar o cancelar tu turno (hasta 24 hs antes):</p>
            <a href={`/turno/${manageToken}`} className="inline-block mt-2 text-purple-700 font-medium underline hover:text-purple-500 transition-colors">
              Modificar o cancelar mi turno
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}/turno/${manageToken}`).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 3000);
                });
              }}
              className="block mx-auto mt-2 px-5 py-1.5 rounded-full border-2 border-purple-700 text-purple-700 text-sm font-medium hover:bg-lilac-100 transition-colors"
            >
              {copied ? "¡Copiado!" : "Copiar enlace"}
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setService(null);
            setDays(null);
            setDate(null);
            setSlots(null);
            setTime(null);
            setStatus("idle");
            setErrorMsg("");
            setManageToken(null);
            const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            document.getElementById("turnos")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
          }}
          className="mt-5 px-6 py-2 rounded-full border-2 border-purple-700 text-purple-700 font-medium hover:bg-lilac-100 transition-colors"
        >
          Reservar otro turno
        </button>
      </div>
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
    <div className="space-y-8">
      {/* Paso 1: servicio */}
      <section aria-label="Paso 1: elegí un servicio">
        <h3 className="font-serif text-xl text-purple-700 mb-3">1. Elegí tu servicio</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          {services.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => pickService(s)}
              aria-pressed={service?.id === s.id}
              className={`text-left rounded-xl border p-4 transition-colors ${
                service?.id === s.id
                  ? "border-purple-500 bg-lilac-100"
                  : "border-lilac-100 bg-white hover:border-lilac-300"
              }`}
            >
              <span className="font-medium block">{s.name}</span>
              <span className="text-sm text-ink/70">
                {s.duration_min} min · {formatARS(s.price_ars)}
              </span>
              {cashDiscountPercent > 0 && cashPrice(s.price_ars, cashDiscountPercent) !== null && (
                <span className="block text-xs text-teal-600 font-medium mt-0.5">
                  {formatARS(cashPrice(s.price_ars, cashDiscountPercent))} en efectivo
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Paso 2: calendario */}
      {service && (
        <section ref={calendarRef} aria-label="Paso 2: elegí el día" className="scroll-mt-20">
          <h3 className="font-serif text-xl text-purple-700 mb-3">2. Elegí el día</h3>
          <div className="max-w-sm rounded-xl border border-lilac-100 p-4 bg-white">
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
        </section>
      )}

      {/* Paso 3: horarios */}
      {service && date && (
        <section ref={slotsRef} aria-label="Paso 3: elegí el horario" className="scroll-mt-20">
          <h3 className="font-serif text-xl text-purple-700 mb-3">3. Elegí el horario</h3>
          {slots === null && <p className="text-sm text-ink/60">Cargando horarios…</p>}
          {slots !== null && slots.length === 0 && (
            <p className="text-sm text-ink/70">No quedan horarios libres ese día. Probá con otra fecha.</p>
          )}
          <div className="flex flex-wrap gap-2">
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
        </section>
      )}

      {/* Paso 4: datos */}
      {service && date && time && (
        <section ref={formRef} aria-label="Paso 4: tus datos" className="scroll-mt-20">
          <h3 className="font-serif text-xl text-purple-700 mb-3">4. Tus datos</h3>
          <form onSubmit={submit} className="space-y-4 max-w-md">
            <div>
              <label htmlFor="bk-name" className="block text-sm font-medium mb-1">Nombre y apellido</label>
              <input id="bk-name" name="customerName" required maxLength={100} autoComplete="name"
                className="w-full rounded-lg border border-lilac-300 px-3 py-2 bg-white" />
            </div>
            <div>
              <label htmlFor="bk-phone" className="block text-sm font-medium mb-1">WhatsApp</label>
              <input id="bk-phone" name="customerPhone" type="tel" required maxLength={25} autoComplete="tel"
                placeholder="Ej: 2494 123456"
                className="w-full rounded-lg border border-lilac-300 px-3 py-2 bg-white" />
            </div>
            <div>
              <label htmlFor="bk-email" className="block text-sm font-medium mb-1">Email</label>
              <input id="bk-email" name="customerEmail" type="email" required maxLength={150} autoComplete="email"
                className="w-full rounded-lg border border-lilac-300 px-3 py-2 bg-white" />
            </div>
            <div>
              <label htmlFor="bk-notes" className="block text-sm font-medium mb-1">Notas (opcional)</label>
              <textarea id="bk-notes" name="notes" rows={2} maxLength={500}
                className="w-full rounded-lg border border-lilac-300 px-3 py-2 bg-white" />
            </div>
            {/* honeypot */}
            <div className="absolute -left-[9999px]" aria-hidden="true">
              <label htmlFor="bk-website">No completar</label>
              <input id="bk-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="flex items-start gap-2">
              <input id="bk-policy" name="acceptPolicy" type="checkbox" required className="mt-1" />
              <label htmlFor="bk-policy" className="text-sm text-ink/80">
                Acepto la política de tolerancia: {policy}
              </label>
            </div>
            {status === "conflict" && (
              <p role="alert" className="text-sm text-red-700">Ese horario acaba de ser ocupado. Elegí otro, por favor.</p>
            )}
            {status === "error" && <p role="alert" className="text-sm text-red-700">{errorMsg}</p>}
            <button
              type="submit"
              disabled={status === "sending"}
              className="px-6 py-3 rounded-full bg-purple-700 text-white font-medium hover:bg-purple-500 transition-colors disabled:opacity-60"
            >
              {status === "sending" ? "Enviando…" : "Reservar turno"}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
