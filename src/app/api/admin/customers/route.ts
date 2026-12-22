import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (!q) return NextResponse.json([]);
  const like = `%${q}%`;
  const rows = await sql`
    SELECT id, name, phone, email FROM customers
    WHERE name ILIKE ${like} OR phone ILIKE ${like} OR email ILIKE ${like} OR instagram ILIKE ${like}
    ORDER BY name
    LIMIT 8`;
  return NextResponse.json(rows, { headers: { "Cache-Control": "no-store" } });
}
