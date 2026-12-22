import { describe, it, expect } from "vitest";
import { cashPrice } from "../src/lib/pricing";

describe("cashPrice", () => {
  it("ejemplos del brief al 20%", () => {
    expect(cashPrice(12000, 20)).toBe(9600);
    expect(cashPrice(18000, 20)).toBe(14400);
    expect(cashPrice(28000, 20)).toBe(22400);
    expect(cashPrice(20000, 20)).toBe(16000);
    expect(cashPrice(16000, 20)).toBe(12800);
    expect(cashPrice(8000, 20)).toBe(6400);
  });

  it("redondea a centenas", () => {
    expect(cashPrice(12350, 20)).toBe(9900);
    expect(cashPrice(12000, 15)).toBe(10200);
  });

  it("null con precio null o porcentaje inválido", () => {
    expect(cashPrice(null, 20)).toBeNull();
    expect(cashPrice(12000, 0)).toBeNull();
    expect(cashPrice(12000, 100)).toBeNull();
    expect(cashPrice(12000, 120)).toBeNull();
  });
});
