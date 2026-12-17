import { describe, it, expect } from "vitest";
import { computeSlots, windowsForDate, zonedDateTime, type WeeklyRow } from "../src/lib/availability";

// Estos tests comparan instantes UTC exactos: no dependen de la zona del equipo
// y deben pasar igual con TZ=UTC, TZ=America/Argentina/Buenos_Aires o cualquier otra.

describe("zonedDateTime", () => {
  it("interpreta fecha y hora en la zona de Buenos Aires sin importar la zona del servidor", () => {
    // TZDate.toISOString() imprime la hora en su zona, con offset -03:00 (Argentina no usa DST desde 2009)
    expect(zonedDateTime("2026-12-19", "09:00").toISOString()).toBe("2026-12-19T09:00:00.000-03:00");
    expect(zonedDateTime("2026-12-19").toISOString()).toBe("2026-12-19T00:00:00.000-03:00");
    // el instante UTC equivalente es 12:00Z
    expect(new Date(zonedDateTime("2026-12-19", "09:00").getTime()).toISOString()).toBe("2026-12-19T12:00:00.000Z");
  });
});

describe("computeSlots independiente de la zona del servidor", () => {
  const weekly: WeeklyRow[] = [{ weekday: 6, start_time: "09:00:00", end_time: "12:30:00" }];
  const SATURDAY = "2026-12-19";
  const now = new Date("2026-01-01T00:00:00Z");

  it("el primer slot es 09:00 ART y el último 11:30 ART", () => {
    const slots = computeSlots({
      date: SATURDAY,
      durationMin: 60,
      weekly,
      exceptions: [],
      busy: [],
      now,
      minNoticeHours: 0,
    });
    expect(slots[0].start.toISOString()).toBe("2026-12-19T12:00:00.000Z");
    expect(slots[slots.length - 1].start.toISOString()).toBe("2026-12-19T14:30:00.000Z");
  });

  it("windowsForDate no cambia de día cerca de medianoche", () => {
    expect(windowsForDate(SATURDAY, weekly, []).length).toBe(1);
    // un día sin ventana semanal tampoco debe heredar la del día anterior/siguiente
    expect(windowsForDate("2026-12-20", weekly, [])).toEqual([]);
  });
});
