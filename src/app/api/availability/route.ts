import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { computeSlots, isDateBookable, TIMEZONE, zonedDateTime, type WeeklyRow, type ExceptionRow } from "@/lib/availability";
import { getNumberSetting } from "@/lib/settings";
import { isValidManageToken } from "@/lib/manage";
import { TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";

const querySchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  manageToken: z.string().optional(),
});

function localDateStr(d: Date | string): string {
  const date = new TZDate(new Date(d), TIMEZONE);
  return format(date, "yyyy-MM-dd");
}

function localTimeStr(d: Date | string): string {
  return format(new TZDate(new Date(d), TIMEZONE), "HH:mm");
}

async function loadData(serviceId: number) {
  const [svcRows, weekly, exceptions, minNotice, maxDays] = await Promise.all([
    sql`SELECT duration_min FROM services WHERE id = ${serviceId} AND active`,
    sql`SELECT weekday, start_time, end_time FROM weekly_availability`,
    sql`SELECT date, start_time, end_time, type FROM availability_exceptions WHERE date >= CURRENT_DATE - INTERVAL '1 day'`,
    getNumberSetting("min_notice_hours", 0),
    getNumberSetting("max_days_ahead", 60),
  ]);
  if (!svcRows.length) return null;
  return {
    durationMin: svcRows[0].duration_min as number,
    weekly: weekly as unknown as WeeklyRow[],
    exceptions: exceptions as unknown as ExceptionRow[],
    minNotice,
    maxDays,
  };
}

async function busyInRange(from: Date, to: Date, manageToken?: string) {
  // Con token válido se excluye el turno propio para que no aparezca como ocupado al reprogramar;
  // si el token no existe, IS DISTINCT FROM no excluye nada y el comportamiento es el mismo
  const rows = manageToken
    ? await sql`
        SELECT starts_at, ends_at FROM appointments
        WHERE status IN ('pending','confirmed') AND starts_at < ${to} AND ends_at > ${from}
          AND manage_token IS DISTINCT FROM ${manageToken}`
    : await sql`
        SELECT starts_at, ends_at FROM appointments
        WHERE status IN ('pending','confirmed') AND starts_at < ${to} AND ends_at > ${from}`;
  return rows as unknown as { starts_at: Date; ends_at: Date }[];
}

export async function GET(req: NextRequest) {
  const params = Object.fromEntries(req.nextUrl.searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success || (!parsed.data.month && !parsed.data.date)) {
    return NextResponse.json({ error: "Parámetros inválidos" }, { status: 400 });
  }
  const manageToken = parsed.data.manageToken && isValidManageToken(parsed.data.manageToken) ? parsed.data.manageToken : undefined;
  const data = await loadData(parsed.data.serviceId);
  if (!data) return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });

  const now = new Date();
  const todayLocal = format(new TZDate(now, TIMEZONE), "yyyy-MM-dd");

  if (parsed.data.date) {
    const from = zonedDateTime(parsed.data.date);
    const to = addDays(from, 1);
    const busy = await busyInRange(from, to, manageToken);
    const slots = computeSlots({
      date: parsed.data.date,
      durationMin: data.durationMin,
      weekly: data.weekly,
      exceptions: data.exceptions,
      busy,
      now,
      minNoticeHours: data.minNotice,
    });
    return NextResponse.json({
      slots: slots.map((s) => localTimeStr(s.start)),
    });
  }

  // Modo mes: mapa fecha -> cantidad de slots
  const month = parsed.data.month!;
  const first = zonedDateTime(`${month}-01`);
  const daysInMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const rangeEnd = addDays(first, daysInMonth);
  const busy = await busyInRange(first, rangeEnd, manageToken);

  const result: Record<string, number> = {};
  for (let d = 0; d < daysInMonth; d++) {
    const day = addDays(first, d);
    const dateStr = localDateStr(day);
    if (!isDateBookable(dateStr, todayLocal, data.maxDays)) continue;
    const dayBusy = busy.filter((b) => localDateStr(b.starts_at) === dateStr);
    const slots = computeSlots({
      date: dateStr,
      durationMin: data.durationMin,
      weekly: data.weekly,
      exceptions: data.exceptions,
      busy: dayBusy,
      now,
      minNoticeHours: data.minNotice,
    });
    result[dateStr] = slots.length;
  }
  return NextResponse.json(result);
}
