import { TZDate } from "@date-fns/tz";
import { addMinutes } from "date-fns";

export const TIMEZONE = "America/Argentina/Buenos_Aires";

// Construye un TZDate por componentes: nunca con strings ISO, que TZDate interpreta
// en la zona del servidor (bug en producción donde el servidor está en UTC)
export function zonedDateTime(dateStr: string, time = "00:00"): TZDate {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new TZDate(y, m - 1, d, hh, mm, 0, TIMEZONE);
}

export type Window = { start: string; end: string };
export type WeeklyRow = { weekday: number; start_time: string; end_time: string };
export type ExceptionRow = {
  date: string | Date;
  start_time: string | null;
  end_time: string | null;
  type: "block" | "extra";
};
export type BusyInterval = { starts_at: Date | string; ends_at: Date | string };

const SLOT_STEP_MIN = 30;

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function subtractWindow(windows: Window[], blockStart: number, blockEnd: number): Window[] {
  const out: Window[] = [];
  for (const w of windows) {
    const ws = toMinutes(w.start);
    const we = toMinutes(w.end);
    if (blockEnd <= ws || blockStart >= we) {
      out.push(w);
      continue;
    }
    if (blockStart > ws) out.push({ start: w.start, end: minutesToTime(blockStart) });
    if (blockEnd < we) out.push({ start: minutesToTime(blockEnd), end: w.end });
  }
  return out;
}

function minutesToTime(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export function windowsForDate(
  dateStr: string,
  weekly: WeeklyRow[],
  exceptions: ExceptionRow[],
): Window[] {
  const day = zonedDateTime(dateStr, "12:00");
  const weekday = day.getDay();
  let windows: Window[] = weekly
    .filter((w) => w.weekday === weekday)
    .map((w) => ({ start: w.start_time.slice(0, 5), end: w.end_time.slice(0, 5) }));

  for (const ex of exceptions) {
    const exDate =
      ex.date instanceof Date
        ? ex.date.toISOString().slice(0, 10)
        : String(ex.date).slice(0, 10);
    if (exDate !== dateStr) continue;
    if (ex.type === "block") {
      if (!ex.start_time || !ex.end_time) return [];
      windows = subtractWindow(windows, toMinutes(ex.start_time.slice(0, 5)), toMinutes(ex.end_time.slice(0, 5)));
    } else {
      if (ex.start_time && ex.end_time) {
        windows.push({ start: ex.start_time.slice(0, 5), end: ex.end_time.slice(0, 5) });
      }
    }
  }
  return windows;
}

export function computeSlots(opts: {
  date: string;
  durationMin: number;
  weekly: WeeklyRow[];
  exceptions: ExceptionRow[];
  busy: BusyInterval[];
  now: Date;
  minNoticeHours?: number;
}): { start: Date; end: Date }[] {
  const { date, durationMin, weekly, exceptions, busy, now } = opts;
  const minNotice = opts.minNoticeHours ?? 0;
  const windows = windowsForDate(date, weekly, exceptions);
  const earliest = addMinutes(now, minNotice * 60);
  const busyIntervals = busy.map((b) => ({
    s: new Date(b.starts_at).getTime(),
    e: new Date(b.ends_at).getTime(),
  }));

  const slots: { start: Date; end: Date }[] = [];
  for (const w of windows) {
    let cursor = zonedDateTime(date, w.start);
    const windowEnd = zonedDateTime(date, w.end);
    while (addMinutes(cursor, durationMin).getTime() <= windowEnd.getTime()) {
      const start = new Date(cursor.getTime());
      const end = addMinutes(start, durationMin);
      const overlaps = busyIntervals.some(
        (b) => start.getTime() < b.e && end.getTime() > b.s,
      );
      if (!overlaps && start.getTime() >= earliest.getTime()) {
        slots.push({ start, end });
      }
      cursor = addMinutes(cursor, SLOT_STEP_MIN) as TZDate;
    }
  }
  return slots;
}

export function isDateBookable(dateStr: string, todayStr: string, maxDaysAhead: number): boolean {
  if (dateStr < todayStr) return false;
  const a = new Date(`${dateStr}T00:00:00Z`).getTime();
  const b = new Date(`${todayStr}T00:00:00Z`).getTime();
  const diffDays = Math.floor((a - b) / 86400000);
  return diffDays <= maxDaysAhead;
}
