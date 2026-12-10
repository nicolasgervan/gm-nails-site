import { describe, it, expect } from "vitest";
import { computeSlots, isDateBookable, type WeeklyRow, type ExceptionRow } from "../src/lib/availability";

// Lunes 2025-06-02. Semanal: lunes a sábado 09:00-14:00 (weekday 1..6)
const weekly: WeeklyRow[] = [1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  start_time: "09:00",
  end_time: "14:00",
}));
const MONDAY = "2025-06-02";
const SUNDAY = "2025-06-01";
const before = new Date("2025-05-31T00:00:00Z");

function slotsOf(date: string, durationMin: number, extra: Partial<Parameters<typeof computeSlots>[0]> = {}) {
  return computeSlots({
    date,
    durationMin,
    weekly,
    exceptions: [],
    busy: [],
    now: before,
    ...extra,
  });
}

function localHour(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

describe("computeSlots", () => {
  it("genera slots cada 30 minutos dentro de la ventana semanal", () => {
    const slots = slotsOf(MONDAY, 60);
    expect(slots.map((s) => localHour(s.start))).toEqual([
      "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00",
    ]);
  });

  it("no ofrece slots cuya duración no entra antes del fin de la ventana", () => {
    const slots = slotsOf(MONDAY, 120);
    const last = slots[slots.length - 1];
    expect(localHour(last.start)).toBe("12:00");
    expect(slots.length).toBe(7);
  });

  it("los slots son instantes UTC correctos para la zona de Argentina", () => {
    const slots = slotsOf(MONDAY, 60);
    // 09:00 en Argentina = 12:00 UTC (sin DST)
    expect(slots[0].start.toISOString()).toBe("2025-06-02T12:00:00.000Z");
  });

  it("excluye slots que se solapan con turnos pending/confirmed", () => {
    const busy = [{
      starts_at: new Date("2025-06-02T13:30:00Z"), // 10:30 AR
      ends_at: new Date("2025-06-02T14:30:00Z"),   // 11:30 AR
    }];
    const times = slotsOf(MONDAY, 60, { busy }).map((s) => localHour(s.start));
    expect(times).not.toContain("10:30");
    expect(times).not.toContain("11:00");
    expect(times).not.toContain("10:00"); // 10:00+60min solapa con 10:30
    expect(times).toContain("09:30");
    expect(times).toContain("11:30");
  });

  it("un turno rechazado o cancelado libera el horario (no se cuenta como ocupado)", () => {
    // El filtrado de estados se hace en la query: busy solo incluye pending/confirmed.
    // Acá verificamos que sin busy el slot está disponible.
    const times = slotsOf(MONDAY, 60).map((s) => localHour(s.start));
    expect(times).toContain("10:30");
  });

  it("bloqueo de día completo elimina todos los slots", () => {
    const exceptions: ExceptionRow[] = [{ date: MONDAY, start_time: null, end_time: null, type: "block" }];
    expect(slotsOf(MONDAY, 60, { exceptions })).toEqual([]);
  });

  it("bloqueo parcial recorta la ventana", () => {
    const exceptions: ExceptionRow[] = [{ date: MONDAY, start_time: "09:00", end_time: "11:00", type: "block" }];
    const times = slotsOf(MONDAY, 60, { exceptions }).map((s) => localHour(s.start));
    expect(times[0]).toBe("11:00");
    expect(times).not.toContain("10:30");
  });

  it("excepción extra agrega ventana en un día cerrado", () => {
    const exceptions: ExceptionRow[] = [{ date: SUNDAY, start_time: "10:00", end_time: "12:00", type: "extra" }];
    const times = slotsOf(SUNDAY, 60, { exceptions }).map((s) => localHour(s.start));
    expect(times).toEqual(["10:00", "10:30", "11:00"]);
  });

  it("domingo sin excepción no tiene slots", () => {
    expect(slotsOf(SUNDAY, 60)).toEqual([]);
  });

  it("filtra slots pasados", () => {
    const now = new Date("2025-06-02T15:35:00Z"); // 12:35 AR
    const times = slotsOf(MONDAY, 60, { now }).map((s) => localHour(s.start));
    expect(times[0]).toBe("13:00");
    expect(times.every((t) => t >= "13:00")).toBe(true);
  });

  it("respeta min_notice_hours", () => {
    const now = new Date("2025-06-02T12:00:00Z"); // 09:00 AR
    const times = slotsOf(MONDAY, 60, { now, minNoticeHours: 4 }).map((s) => localHour(s.start));
    expect(times[0]).toBe("13:00");
  });
});

describe("isDateBookable (max_days_ahead)", () => {
  it("rechaza fechas pasadas", () => {
    expect(isDateBookable("2025-06-01", "2025-06-02", 60)).toBe(false);
  });
  it("acepta fechas dentro del rango", () => {
    expect(isDateBookable("2025-06-10", "2025-06-02", 60)).toBe(true);
    expect(isDateBookable("2025-08-01", "2025-06-02", 60)).toBe(true);
  });
  it("rechaza fechas más allá de max_days_ahead", () => {
    expect(isDateBookable("2025-08-02", "2025-06-02", 60)).toBe(false);
    expect(isDateBookable("2025-06-10", "2025-06-02", 7)).toBe(false);
  });
});
