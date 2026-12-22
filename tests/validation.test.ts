import { describe, it, expect } from "vitest";
import { appointmentSchema } from "../src/lib/validation";

const valid = {
  serviceId: 1,
  date: "2025-06-02",
  time: "10:00",
  customerName: "María Pérez",
  customerPhone: "+54 9 2494 123456",
  customerEmail: "maria@example.com",
  notes: "",
  acceptPolicy: true,
  website: "",
};

describe("appointmentSchema", () => {
  it("acepta datos válidos con teléfono argentino flexible", () => {
    for (const phone of ["+54 9 2494 123456", "2494123456", "2494-123456", "(2494) 12-3456", "+5492494123456"]) {
      const r = appointmentSchema.safeParse({ ...valid, customerPhone: phone });
      expect(r.success, phone).toBe(true);
    }
  });

  it("rechaza email inválido", () => {
    expect(appointmentSchema.safeParse({ ...valid, customerEmail: "no-es-email" }).success).toBe(false);
  });

  it("rechaza teléfono inválido", () => {
    expect(appointmentSchema.safeParse({ ...valid, customerPhone: "abc" }).success).toBe(false);
  });

  it("rechaza si no acepta la política", () => {
    expect(appointmentSchema.safeParse({ ...valid, acceptPolicy: false }).success).toBe(false);
  });

  it("rechaza fechas con formato inválido", () => {
    expect(appointmentSchema.safeParse({ ...valid, date: "02/06/2025" }).success).toBe(false);
  });

  it("rechaza nombre muy corto y notas muy largas", () => {
    expect(appointmentSchema.safeParse({ ...valid, customerName: "M" }).success).toBe(false);
    expect(appointmentSchema.safeParse({ ...valid, notes: "x".repeat(501) }).success).toBe(false);
  });

  it("deja pasar el honeypot relleno para que la ruta lo detecte y simule éxito", () => {
    const empty = appointmentSchema.safeParse(valid);
    expect(empty.success && empty.data.website).toBe("");
    const filled = appointmentSchema.safeParse({ ...valid, website: "spam-bot" });
    expect(filled.success && filled.data.website).toBe("spam-bot");
    const omitted = appointmentSchema.safeParse({ ...valid, website: undefined });
    expect(omitted.success && omitted.data.website).toBe("");
  });
});
