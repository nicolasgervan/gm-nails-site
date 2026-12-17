import { describe, it, expect } from "vitest";
import { whatsappNumber } from "../src/lib/whatsapp";

describe("whatsappNumber", () => {
  it("ejemplos del brief", () => {
    expect(whatsappNumber("+54 9 2494 365314")).toBe("5492494365314");
    expect(whatsappNumber("2494365314")).toBe("5492494365314");
    expect(whatsappNumber("02494 365314")).toBe("5492494365314");
    expect(whatsappNumber("0249 15 4365314")).toBe("5492494365314");
    expect(whatsappNumber("(011) 15-5555-1234")).toBe("5491155551234");
    expect(whatsappNumber("+54 2494 365314")).toBe("5492494365314");
    expect(whatsappNumber("123")).toBeNull();
  });

  it("casos borde", () => {
    expect(whatsappNumber("")).toBeNull();
    expect(whatsappNumber("+54 9 11 5555 1234")).toBe("5491155551234");
    expect(whatsappNumber("005492494365314")).toBe("5492494365314");
    expect(whatsappNumber("15-2494-365314")).toBeNull(); // 15 inicial sin área no se puede saber
    expect(whatsappNumber("+54 9 2494 36-5314 ext 99")).toBeNull(); // dígitos de más
  });

  it("área de 4 dígitos con 15", () => {
    // 2494 es área de 4: 2494 15 365314 -> dígitos 249415365314 (12) -> quitar 15 -> 2494365314
    expect(whatsappNumber("2494 15 365314")).toBe("5492494365314");
  });
});
