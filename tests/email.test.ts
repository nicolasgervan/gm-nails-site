import { describe, it, expect, vi, afterEach } from "vitest";
import { sendEmail } from "../src/lib/email";

vi.mock("resend", () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: { send: vi.fn().mockResolvedValue({ data: { id: "mocked" }, error: null }) },
  })),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function captureHtml(): Promise<string> {
  const spy = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubEnv("RESEND_API_KEY", "");
  await sendEmail({ to: "maria@example.com", subject: "Prueba", title: "Hola", body: "<p>Body</p>" });
  const logged = spy.mock.calls.map((c) => String(c[0])).join("\n");
  expect(logged).toContain("[email dev]");
  return logged;
}

describe("sendEmail brandHtml", () => {
  it("usa la URL de producción para el logo cuando NEXT_PUBLIC_SITE_URL es localhost", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    const html = await captureHtml();
    expect(html).toContain("https://gm-nails-site.vercel.app/logo-email.png");
    expect(html).toContain('width="72"');
    expect(html).toContain('alt="GM Nails Studio"');
  });

  it("usa la URL configurada cuando NEXT_PUBLIC_SITE_URL es un dominio propio", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://ejemplo.com");
    const html = await captureHtml();
    expect(html).toContain("https://ejemplo.com/logo-email.png");
  });

  it("mantiene el texto GM Nails Studio como respaldo", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    const html = await captureHtml();
    expect(html).toContain("Nails Studio</span>");
  });
});
