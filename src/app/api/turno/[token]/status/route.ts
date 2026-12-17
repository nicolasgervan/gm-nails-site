import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { isValidManageToken, canManage } from "@/lib/manage";
import { rateLimit } from "@/lib/ratelimit";
import { getNumberSetting } from "@/lib/settings";

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isValidManageToken(token)) {
    return NextResponse.json({ error: "Enlace inválido" }, { status: 404 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`manageStatus:${ip}`, 60, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Demasiados intentos. Probá en unos minutos." }, { status: 429 });
  }
  const rows = await sql`
    SELECT a.status, a.starts_at, s.name AS service_name
    FROM appointments a JOIN services s ON s.id = a.service_id
    WHERE a.manage_token = ${token}`;
  if (!rows.length) {
    return NextResponse.json({ error: "Enlace inválido" }, { status: 404 });
  }
  const cutoffHours = await getNumberSetting("manage_cutoff_hours", 24);
  const a = rows[0];
  return NextResponse.json(
    {
      status: a.status,
      startsAt: new Date(a.starts_at).toISOString(),
      serviceName: a.service_name,
      canManage: canManage(a.starts_at, new Date(), cutoffHours),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
