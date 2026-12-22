import { z } from "zod";
import { whatsappNumber } from "./whatsapp";
import { phoneRegex } from "./validation";

// Clave de dedupe de la agenda: el número normalizado de WhatsApp si se puede,
// si no los dígitos crudos (y si no hay dígitos, el texto recortado).
export function phoneKey(raw: string): string {
  const wa = whatsappNumber(raw);
  if (wa) return wa;
  const digits = raw.replace(/\D/g, "");
  return digits || raw.trim();
}

export function normalizeInstagram(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  s = s.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "");
  s = s.replace(/^@/, "");
  s = s.split(/[/?#]/)[0];
  if (!/^[A-Za-z0-9._]{1,30}$/.test(s)) return null;
  return s;
}

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre").max(100),
  phone: z.string().trim().regex(phoneRegex, "Ingresá un WhatsApp válido").max(25),
  email: z
    .string()
    .trim()
    .max(150)
    .transform((v) => (v === "" ? null : v))
    .pipe(z.string().email("Ingresá un email válido").nullable())
    .optional()
    .transform((v) => v ?? null),
  instagram: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v ? normalizeInstagram(v) : null)),
  birthday: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
        .refine((v) => {
          const d = new Date(`${v}T12:00:00Z`);
          if (Number.isNaN(d.getTime())) return false;
          if (v < "1900-01-01") return false;
          const today = new Date();
          const todayStr = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}-${String(today.getUTCDate()).padStart(2, "0")}`;
          return v <= todayStr;
        }, "El cumpleaños no puede ser una fecha futura")
        .nullable(),
    )
    .nullable(),
  notes: z.string().trim().max(1000).optional().default(""),
});

export type CustomerInput = z.infer<typeof customerSchema>;

// Inserta o reutiliza la ficha por teléfono sin pisar datos existentes:
// solo completa el email si la ficha no tenía. Devuelve id, name y email de la ficha.
export async function upsertCustomerByPhone(
  sql: import("postgres").Sql,
  input: { name: string; phone: string; email: string | null },
): Promise<{ id: number; name: string; email: string | null }> {
  const key = phoneKey(input.phone);
  const rows = await sql<{ id: number; name: string; email: string | null }[]>`
    INSERT INTO customers (name, phone, phone_key, email)
    VALUES (${input.name.slice(0, 100)}, ${input.phone.slice(0, 25)}, ${key}, ${input.email})
    ON CONFLICT (phone_key) DO UPDATE SET email = COALESCE(customers.email, EXCLUDED.email), updated_at = now()
    RETURNING id, name, email`;
  return rows[0];
}
