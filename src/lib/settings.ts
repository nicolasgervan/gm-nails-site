import { sql } from "./db";

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const rows = await sql`SELECT value FROM site_settings WHERE key = ${key}`;
  if (!rows.length) return fallback;
  return rows[0].value as T;
}

export async function getNumberSetting(key: string, fallback: number): Promise<number> {
  const v = await getSetting<unknown>(key, fallback);
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export type ContactSettings = {
  whatsapp: string;
  whatsapp_link: string;
  email: string;
  address: string;
  hours: string;
  instagram: string;
  instagram_url: string;
  about_text: string;
  about_photo: string;
  tolerance_policy: string;
};

export async function getContactSettings(): Promise<ContactSettings> {
  const rows = await sql`SELECT key, value FROM site_settings`;
  const map: Record<string, unknown> = {};
  for (const r of rows) map[r.key] = r.value;
  const str = (k: string, d: string) => (typeof map[k] === "string" ? (map[k] as string) : d);
  return {
    whatsapp: str("whatsapp", "+54 9 2494 365314"),
    whatsapp_link: str("whatsapp_link", "https://wa.me/5492494365314"),
    email: str("email", "giigii.morazzo@gmail.com"),
    address: str("address", "Las Heras 970, Local 1, Tandil, Buenos Aires"),
    hours: str("hours", "Lunes a sábado de 9 a 14 hs"),
    instagram: str("instagram", "@gm_nailstandil"),
    instagram_url: str("instagram_url", "https://instagram.com/gm_nailstandil"),
    about_text: str("about_text", ""),
    about_photo: str("about_photo", ""),
    tolerance_policy: str("tolerance_policy", ""),
  };
}
