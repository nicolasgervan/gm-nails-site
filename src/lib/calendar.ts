const TOKEN_URL = "https://oauth2.googleapis.com/token";
const EVENTS_URL = "https://www.googleapis.com/calendar/v3/calendars";
const TZ = "America/Argentina/Buenos_Aires";

let cachedToken: { value: string; expiresAt: number } | null = null;

export function calendarEnabled(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN);
}

export type CalendarAppointment = {
  serviceName: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  notes: string;
  startsAt: Date | string;
  endsAt: Date | string;
  manageUrl?: string;
};

export function buildEventBody(a: CalendarAppointment): object {
  const lines = [`WhatsApp: ${a.customerPhone}`];
  if (a.customerEmail) lines.push(`Email: ${a.customerEmail}`);
  if (a.notes.trim()) lines.push(`Notas: ${a.notes}`);
  if (a.manageUrl) lines.push(`Modificar o cancelar: ${a.manageUrl}`);
  return {
    summary: `${a.serviceName} · ${a.customerName}`,
    description: lines.join("\n"),
    start: { dateTime: new Date(a.startsAt).toISOString(), timeZone: TZ },
    end: { dateTime: new Date(a.endsAt).toISOString(), timeZone: TZ },
    ...(a.customerEmail ? { attendees: [{ email: a.customerEmail, displayName: a.customerName }] } : {}),
    reminders: {
      useDefault: false,
      overrides: [
        { method: "popup", minutes: 1440 },
        { method: "popup", minutes: 60 },
      ],
    },
  };
}

async function accessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) return cachedToken.value;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
    }).toString(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Google token error ${res.status}: ${JSON.stringify(data)}`);
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return cachedToken.value;
}

function eventsBase(): string {
  const id = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID ?? "primary");
  return `${EVENTS_URL}/${id}/events`;
}

async function googleFetch(url: string, init: RequestInit): Promise<Response> {
  const token = await accessToken();
  return fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
}

export async function createCalendarEvent(a: CalendarAppointment): Promise<string | null> {
  if (!calendarEnabled()) return null;
  const sendUpdates = a.customerEmail ? "all" : "none";
  const res = await googleFetch(`${eventsBase()}?sendUpdates=${sendUpdates}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildEventBody(a)),
  });
  if (!res.ok) throw new Error(`Google Calendar create error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.id ?? null;
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  if (!calendarEnabled()) return;
  const res = await googleFetch(`${eventsBase()}/${encodeURIComponent(eventId)}?sendUpdates=all`, { method: "DELETE" });
  if (res.ok || res.status === 404 || res.status === 410) return;
  throw new Error(`Google Calendar delete error ${res.status}: ${await res.text()}`);
}

export function resetTokenCache(): void {
  cachedToken = null;
}
