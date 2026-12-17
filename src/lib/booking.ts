import { sql } from "./db";
import { computeSlots, TIMEZONE, zonedDateTime, type WeeklyRow, type ExceptionRow } from "./availability";
import { getNumberSetting } from "./settings";
import { TZDate } from "@date-fns/tz";

// Resuelve un slot real y libre para una fecha/hora pedidas, revalidando en el servidor.
// Devuelve null si no está disponible. excludeAppointmentId omite ese turno de los ocupados
// (para reprogramar sin chocar con el propio).
export async function resolveSlot(opts: {
  durationMin: number;
  date: string;
  time: string;
  excludeAppointmentId?: number | string;
}): Promise<{ start: Date; end: Date } | null> {
  const { durationMin, date, time, excludeAppointmentId } = opts;
  const [weekly, exceptions, minNotice] = await Promise.all([
    sql`SELECT weekday, start_time, end_time FROM weekly_availability`,
    sql`SELECT date, start_time, end_time, type FROM availability_exceptions WHERE date = ${date}`,
    getNumberSetting("min_notice_hours", 0),
  ]);
  const dayStart = zonedDateTime(date);
  const dayEnd = new Date(dayStart.getTime() + 86400000);
  const busy = excludeAppointmentId
    ? await sql`
        SELECT starts_at, ends_at FROM appointments
        WHERE status IN ('pending','confirmed')
          AND starts_at < ${dayEnd} AND ends_at > ${dayStart}
          AND id <> ${excludeAppointmentId}`
    : await sql`
        SELECT starts_at, ends_at FROM appointments
        WHERE status IN ('pending','confirmed')
          AND starts_at < ${dayEnd} AND ends_at > ${dayStart}`;
  const slots = computeSlots({
    date,
    durationMin,
    weekly: weekly as unknown as WeeklyRow[],
    exceptions: exceptions as unknown as ExceptionRow[],
    busy: busy as unknown as { starts_at: Date; ends_at: Date }[],
    now: new Date(),
    minNoticeHours: minNotice,
  });
  const wanted = slots.find(
    (s) =>
      new TZDate(s.start, TIMEZONE).getHours() === Number(time.slice(0, 2)) &&
      new TZDate(s.start, TIMEZONE).getMinutes() === Number(time.slice(3, 5)),
  );
  return wanted ?? null;
}
