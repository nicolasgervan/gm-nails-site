import { describe, it, expect, beforeAll, afterAll } from "vitest";
import postgres from "postgres";

// Test contra la DB real local: el constraint de exclusión impide doble reserva concurrente.
const url = process.env.DATABASE_URL ?? "postgres://localhost:5432/gm_nails";
const sql = postgres(url, { max: 5 });

describe("doble reserva concurrente (DB real)", () => {
  let serviceId: number;
  let apptIds: string[] = [];

  beforeAll(async () => {
    const rows = await sql`INSERT INTO services (name, duration_min, sort_order)
      VALUES ('Test doble reserva', 60, 999) RETURNING id`;
    serviceId = rows[0].id;
  });

  afterAll(async () => {
    if (apptIds.length) await sql`DELETE FROM appointments WHERE id = ANY(${apptIds})`;
    await sql`DELETE FROM appointments WHERE service_id = ${serviceId}`;
    await sql`DELETE FROM services WHERE id = ${serviceId}`;
    await sql.end();
  });

  it("dos inserts simultáneos al mismo slot: exactamente uno entra y el otro falla con 23P01", async () => {
    const start = "2030-06-03T12:00:00Z"; // 09:00 AR, un lunes
    const end = "2030-06-03T13:00:00Z";

    async function tryInsert(n: number) {
      try {
        const rows = await sql`INSERT INTO appointments
          (service_id, starts_at, ends_at, customer_name, customer_phone, customer_email)
          VALUES (${serviceId}, ${start}, ${end}, ${"Test " + n}, '2494000000', ${"t" + n + "@example.com"})
          RETURNING id`;
        apptIds.push(rows[0].id);
        return { ok: true as const };
      } catch (err) {
        return { ok: false as const, code: (err as { code?: string }).code };
      }
    }

    const results = await Promise.all([tryInsert(1), tryInsert(2)]);
    const okCount = results.filter((r) => r.ok).length;
    const conflicts = results.filter((r) => !r.ok && r.code === "23P01").length;
    expect(okCount).toBe(1);
    expect(conflicts).toBe(1);
  });

  it("un turno cancelado no bloquea el slot", async () => {
    const start = "2030-06-04T12:00:00Z";
    const end = "2030-06-04T13:00:00Z";
    const r1 = await sql`INSERT INTO appointments
      (service_id, starts_at, ends_at, customer_name, customer_phone, customer_email, status)
      VALUES (${serviceId}, ${start}, ${end}, 'Cancelado', '2494000000', 'c@example.com', 'cancelled')
      RETURNING id`;
    apptIds.push(r1[0].id);
    // Debe poder insertarse otro en el mismo horario porque el anterior está cancelado
    const r2 = await sql`INSERT INTO appointments
      (service_id, starts_at, ends_at, customer_name, customer_phone, customer_email)
      VALUES (${serviceId}, ${start}, ${end}, 'Nuevo', '2494000000', 'n@example.com')
      RETURNING id`;
    apptIds.push(r2[0].id);
    expect(r2.length).toBe(1);
  });
});
