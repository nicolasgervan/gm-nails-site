import { describe, it, expect } from "vitest";
import { phoneKey, normalizeInstagram, customerSchema } from "../src/lib/customers";
import { phoneKey as scriptPhoneKey } from "../scripts/phone-key.mjs";

describe("phoneKey", () => {
  it("normaliza los formatos de whatsapp.test", () => {
    expect(phoneKey("+54 9 2494 365314")).toBe("5492494365314");
    expect(phoneKey("2494365314")).toBe("5492494365314");
    expect(phoneKey("02494 365314")).toBe("5492494365314");
    expect(phoneKey("0249 15 4365314")).toBe("5492494365314");
    expect(phoneKey("(011) 15-5555-1234")).toBe("5491155551234");
    expect(phoneKey("+54 2494 365314")).toBe("5492494365314");
  });

  it("cae a dígitos crudos o al texto cuando no se puede normalizar", () => {
    expect(phoneKey("123")).toBe("123");
    expect(phoneKey("  x  ")).toBe("x");
  });

  it("coincide con la implementación duplicada del script de backfill", () => {
    const casos = [
      "+54 9 2494 365314", "2494365314", "02494 365314", "0249 15 4365314",
      "(011) 15-5555-1234", "+54 2494 365314", "123", "abc", "",
      "15-2494-123456", "0054 2494 365314", "+54 9 11 5555 1234",
    ];
    for (const c of casos) {
      expect(scriptPhoneKey(c), `caso ${c}`).toBe(phoneKey(c));
    }
  });
});

describe("normalizeInstagram", () => {
  it("variantes válidas", () => {
    expect(normalizeInstagram("@gisele.morazzo")).toBe("gisele.morazzo");
    expect(normalizeInstagram("gisele.morazzo")).toBe("gisele.morazzo");
    expect(normalizeInstagram("instagram.com/gisele.morazzo")).toBe("gisele.morazzo");
    expect(normalizeInstagram("https://www.instagram.com/gisele.morazzo/?hl=es")).toBe("gisele.morazzo");
    expect(normalizeInstagram("http://instagram.com/gi_gi99")).toBe("gi_gi99");
  });

  it("inválidos", () => {
    expect(normalizeInstagram("")).toBeNull();
    expect(normalizeInstagram("   ")).toBeNull();
    expect(normalizeInstagram("usuario con espacios")).toBeNull();
    expect(normalizeInstagram("a".repeat(31))).toBeNull();
    expect(normalizeInstagram("@!mal")).toBeNull();
  });
});

describe("customerSchema", () => {
  const base = { name: "Ana García", phone: "2494365314" };

  it("acepta el mínimo y transforma vacíos a null", () => {
    const r = customerSchema.parse({ ...base, email: "", instagram: "", birthday: "", notes: "" });
    expect(r.email).toBeNull();
    expect(r.instagram).toBeNull();
    expect(r.birthday).toBeNull();
  });

  it("email inválido falla", () => {
    expect(customerSchema.safeParse({ ...base, email: "no-es-mail" }).success).toBe(false);
  });

  it("cumpleaños futuro o inválido falla", () => {
    expect(customerSchema.safeParse({ ...base, birthday: "2999-01-01" }).success).toBe(false);
    expect(customerSchema.safeParse({ ...base, birthday: "1899-12-31" }).success).toBe(false);
    expect(customerSchema.safeParse({ ...base, birthday: "no-fecha" }).success).toBe(false);
    expect(customerSchema.safeParse({ ...base, birthday: "1990-05-15" }).success).toBe(true);
  });

  it("normaliza instagram y limita notas", () => {
    const r = customerSchema.parse({ ...base, instagram: "@ana.g", notes: "ok" });
    expect(r.instagram).toBe("ana.g");
    expect(customerSchema.safeParse({ ...base, notes: "x".repeat(1001) }).success).toBe(false);
  });
});
