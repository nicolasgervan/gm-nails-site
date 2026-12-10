import { cookies } from "next/headers";
import { verifySessionToken, SESSION_COOKIE } from "./auth";

export async function requireAdmin(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;
  if (!session) throw new Error("No autorizado");
}
