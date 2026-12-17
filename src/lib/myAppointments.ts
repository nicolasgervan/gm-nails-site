import { isValidManageToken } from "./manage";

export const STORAGE_KEY = "gm_my_appointments";

export type Stored = { token: string; savedAt: number };

export function parseStored(json: string | null): Stored[] {
  if (!json) return [];
  try {
    const data: unknown = JSON.parse(json);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (e): e is Stored =>
        typeof e === "object" && e !== null &&
        typeof (e as Stored).token === "string" && isValidManageToken((e as Stored).token) &&
        typeof (e as Stored).savedAt === "number",
    );
  } catch {
    return [];
  }
}

export function addStored(list: Stored[], token: string, now: number): Stored[] {
  return [{ token, savedAt: now }, ...list.filter((e) => e.token !== token)].slice(0, 5);
}

export function removeStored(list: Stored[], token: string): Stored[] {
  return list.filter((e) => e.token !== token);
}
