import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { buildEventBody, calendarEnabled, createCalendarEvent, deleteCalendarEvent, resetTokenCache } from "../src/lib/calendar";

const sample = {
  serviceName: "Manicura semipermanente",
  customerName: "María Pérez",
  customerPhone: "+54 9 2494 123456",
  customerEmail: "maria@example.com",
  notes: "",
  startsAt: "2025-06-02T13:00:00.000Z",
  endsAt: "2025-06-02T14:30:00.000Z",
};

function stubGoogleEnv() {
  vi.stubEnv("GOOGLE_CLIENT_ID", "cid");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "csecret");
  vi.stubEnv("GOOGLE_REFRESH_TOKEN", "rtok");
}

function clearGoogleEnv() {
  vi.stubEnv("GOOGLE_CLIENT_ID", "");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  vi.stubEnv("GOOGLE_REFRESH_TOKEN", "");
}

function jsonResponse(body: unknown, init: { status?: number } = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  resetTokenCache();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("buildEventBody", () => {
  it("arma summary, timeZone, attendees y reminders", () => {
    const body = buildEventBody(sample) as Record<string, any>;
    expect(body.summary).toBe("Manicura semipermanente · María Pérez");
    expect(body.start).toEqual({ dateTime: "2025-06-02T13:00:00.000Z", timeZone: "America/Argentina/Buenos_Aires" });
    expect(body.end.timeZone).toBe("America/Argentina/Buenos_Aires");
    expect(body.attendees).toEqual([{ email: "maria@example.com", displayName: "María Pérez" }]);
    expect(body.reminders).toEqual({
      useDefault: false,
      overrides: [
        { method: "popup", minutes: 1440 },
        { method: "popup", minutes: 60 },
      ],
    });
  });

  it("incluye Modificar o cancelar solo si viene manageUrl", () => {
    const sinUrl = buildEventBody(sample) as Record<string, any>;
    expect(sinUrl.description).not.toContain("Modificar o cancelar");
    const conUrl = buildEventBody({ ...sample, manageUrl: "https://gm-nails-site.vercel.app/turno/abc123" }) as Record<string, any>;
    expect(conUrl.description).toContain("Modificar o cancelar: https://gm-nails-site.vercel.app/turno/abc123");
  });

  it("incluye Notas solo si hay notas", () => {
    const sinNotas = buildEventBody(sample) as Record<string, any>;
    expect(sinNotas.description).not.toContain("Notas:");
    expect(sinNotas.description).toContain("WhatsApp: +54 9 2494 123456");
    const conNotas = buildEventBody({ ...sample, notes: "Uñas quebradizas" }) as Record<string, any>;
    expect(conNotas.description).toContain("Notas: Uñas quebradizas");
  });
});

describe("sin configuración de Google", () => {
  it("calendarEnabled es false y createCalendarEvent resuelve null sin llamar fetch", async () => {
    clearGoogleEnv();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(calendarEnabled()).toBe(false);
    await expect(createCalendarEvent(sample)).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("con configuración de Google", () => {
  it("createCalendarEvent pide token y luego crea el evento con sendUpdates=all", async () => {
    stubGoogleEnv();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: "ya-token", expires_in: 3600 }))
      .mockResolvedValueOnce(jsonResponse({ id: "evt123" }));
    vi.stubGlobal("fetch", fetchMock);

    const id = await createCalendarEvent(sample);
    expect(id).toBe("evt123");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://oauth2.googleapis.com/token");
    const [eventsUrl, eventsInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(eventsUrl).toContain("/events?sendUpdates=all");
    expect(eventsInit.method).toBe("POST");
    expect((eventsInit.headers as Record<string, string>).Authorization).toBe("Bearer ya-token");
  });

  it("deleteCalendarEvent ignora 404 y lanza ante 500", async () => {
    stubGoogleEnv();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: "ya-token", expires_in: 3600 }))
      .mockResolvedValueOnce(new Response("", { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(deleteCalendarEvent("evt-inexistente")).resolves.toBeUndefined();

    resetTokenCache();
    const fetchMock2 = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: "ya-token", expires_in: 3600 }))
      .mockResolvedValueOnce(new Response("internal error", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock2);
    await expect(deleteCalendarEvent("evt123")).rejects.toThrow(/500/);
  });
});

describe("buildEventBody sin email", () => {
  it("omite attendees y no imprime 'Email:' vacío", () => {
    const body = buildEventBody({
      serviceName: "Manicuría",
      customerName: "Ana",
      customerPhone: "2494",
      customerEmail: null,
      notes: "",
      startsAt: "2026-01-10T13:00:00.000Z",
      endsAt: "2026-01-10T14:00:00.000Z",
    }) as Record<string, unknown>;
    expect(body.attendees).toBeUndefined();
    expect(String(body.description)).not.toContain("Email:");
    expect(String(body.description)).toContain("WhatsApp: 2494");
  });
});
