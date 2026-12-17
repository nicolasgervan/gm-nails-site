import { describe, it, expect } from "vitest";
import { parseStored, addStored, removeStored, STORAGE_KEY } from "../src/lib/myAppointments";

const tok = (c: string) => c.repeat(64);
const T1 = tok("a"), T2 = tok("b"), T3 = tok("c");

describe("parseStored", () => {
  it("null y JSON roto devuelven []", () => {
    expect(parseStored(null)).toEqual([]);
    expect(parseStored("{roto")).toEqual([]);
    expect(parseStored("42")).toEqual([]);
    expect(parseStored('"string"')).toEqual([]);
  });

  it("filtra entradas inválidas", () => {
    const json = JSON.stringify([
      { token: T1, savedAt: 1 },
      { token: "corto", savedAt: 2 },
      { token: T2.toUpperCase(), savedAt: 3 },
      { token: T3 },
      { token: 123, savedAt: 4 },
      null,
      "x",
    ]);
    expect(parseStored(json)).toEqual([{ token: T1, savedAt: 1 }]);
  });

  it("parsea lista válida", () => {
    const list = [{ token: T1, savedAt: 10 }, { token: T2, savedAt: 20 }];
    expect(parseStored(JSON.stringify(list))).toEqual(list);
  });
});

describe("addStored", () => {
  it("agrega primero y deduplica", () => {
    let list = addStored([], T1, 100);
    list = addStored(list, T2, 200);
    expect(list.map((e) => e.token)).toEqual([T2, T1]);
    list = addStored(list, T1, 300);
    expect(list.map((e) => e.token)).toEqual([T1, T2]);
    expect(list[0].savedAt).toBe(300);
  });

  it("máximo 5 entradas", () => {
    let list: { token: string; savedAt: number }[] = [];
    for (const c of ["a", "b", "c", "d", "e", "f"]) list = addStored(list, tok(c), 1);
    expect(list.length).toBe(5);
    expect(list[0].token).toBe(tok("f"));
    expect(list.some((e) => e.token === tok("a"))).toBe(false);
  });
});

describe("removeStored", () => {
  it("quita solo el token indicado", () => {
    const list = [{ token: T1, savedAt: 1 }, { token: T2, savedAt: 2 }];
    expect(removeStored(list, T1)).toEqual([{ token: T2, savedAt: 2 }]);
    expect(removeStored(list, tok("z"))).toEqual(list);
  });
});
