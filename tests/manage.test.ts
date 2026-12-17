import { describe, it, expect } from "vitest";
import { isValidManageToken, canManage } from "../src/lib/manage";

describe("isValidManageToken", () => {
  it("acepta 64 hex minúsculas", () => {
    expect(isValidManageToken("a".repeat(64))).toBe(true);
    expect(isValidManageToken("0123456789abcdef".repeat(4))).toBe(true);
  });

  it("rechaza longitud errónea", () => {
    expect(isValidManageToken("a".repeat(63))).toBe(false);
    expect(isValidManageToken("a".repeat(65))).toBe(false);
    expect(isValidManageToken("")).toBe(false);
  });

  it("rechaza mayúsculas", () => {
    expect(isValidManageToken("A".repeat(64))).toBe(false);
    expect(isValidManageToken("a".repeat(32) + "B" + "c".repeat(31))).toBe(false);
  });

  it("rechaza caracteres no hex", () => {
    expect(isValidManageToken("g".repeat(64))).toBe(false);
    expect(isValidManageToken("a".repeat(63) + "-")).toBe(false);
    expect(isValidManageToken("a".repeat(32) + " " + "a".repeat(31))).toBe(false);
  });
});

describe("canManage", () => {
  const now = new Date("2026-12-19T12:00:00Z");
  const h = 3600000;

  it("justo en el límite (24 hs antes) permite gestionar", () => {
    const startsAt = new Date(now.getTime() + 24 * h);
    expect(canManage(startsAt, now, 24)).toBe(true);
  });

  it("un minuto antes del límite no permite", () => {
    const startsAt = new Date(now.getTime() + 24 * h - 60000);
    expect(canManage(startsAt, now, 24)).toBe(false);
  });

  it("acepta string de fecha", () => {
    expect(canManage("2026-12-21T12:00:00Z", now, 24)).toBe(true);
  });

  it("con cutoff 0 permite hasta el mismo instante de inicio", () => {
    expect(canManage(new Date(now.getTime()), now, 0)).toBe(true);
    expect(canManage(new Date(now.getTime() - 1), now, 0)).toBe(false);
  });
});
