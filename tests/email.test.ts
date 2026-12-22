import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sendEmail, smtpFrom } from "../src/lib/email";
import { Resend } from "resend";
import nodemailer from "nodemailer";

vi.mock("resend", () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: { send: vi.fn().mockResolvedValue({ data: { id: "mocked" }, error: null }) },
  })),
}));

const sendMailMock = vi.fn().mockResolvedValue({ messageId: "gmail-id-1" });
vi.mock("nodemailer", () => ({
  default: {
    createTransport: vi.fn().mockImplementation(() => ({ sendMail: sendMailMock })),
  },
}));

beforeEach(() => {
  vi.mocked(nodemailer.createTransport).mockImplementation(() => ({ sendMail: sendMailMock }) as never);
  vi.mocked(Resend).mockImplementation(() => ({
    emails: { send: vi.fn().mockResolvedValue({ data: { id: "mocked" }, error: null }) },
  }) as never);
  sendMailMock.mockResolvedValue({ messageId: "gmail-id-1" });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  sendMailMock.mockClear();
  vi.mocked(nodemailer.createTransport).mockClear();
  vi.mocked(Resend).mockClear();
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
    expect(html).toContain('width="160"');
    expect(html).toContain('height="160"');
    expect(html).toContain('alt="GM Nails Studio"');
  });

  it("usa la URL configurada cuando NEXT_PUBLIC_SITE_URL es un dominio propio", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://ejemplo.com");
    const html = await captureHtml();
    expect(html).toContain("https://ejemplo.com/logo-email.png");
  });

  it("la cabecera ya no tiene el título en span y el footer sigue intacto", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    const html = await captureHtml();
    expect(html).not.toContain("font-style:italic");
    expect(html).toContain("/logo-email.png");
    expect(html).toContain('alt="GM Nails Studio"');
    expect(html).toContain("GM Nails Studio · Las Heras 970");
  });
});


describe("smtpFrom", () => {
  it("ignora EMAIL_FROM con dominio no-Google y usa la cuenta autenticada", () => {
    expect(smtpFrom("gisele@gmail.com", "GM Nails <onboarding@resend.dev>")).toBe("GM Nails Studio <gisele@gmail.com>");
    expect(smtpFrom("gisele@gmail.com", "turnos@gmnails.example")).toBe("GM Nails Studio <gisele@gmail.com>");
  });

  it("respeta EMAIL_FROM si es de gmail", () => {
    expect(smtpFrom("gisele@gmail.com", "GM Nails <otra@gmail.com>")).toBe("GM Nails <otra@gmail.com>");
  });

  it("sin EMAIL_FROM usa el nombre por defecto", () => {
    expect(smtpFrom("gisele@gmail.com")).toBe("GM Nails Studio <gisele@gmail.com>");
  });
});

describe("sendEmail con Gmail SMTP", () => {
  it("usa createTransport con smtp.gmail.com y no instancia Resend", async () => {
    vi.stubEnv("GMAIL_USER", "gisele@gmail.com");
    vi.stubEnv("GMAIL_APP_PASSWORD", "pass-de-prueba");
    vi.stubEnv("EMAIL_FROM", "GM Nails <onboarding@resend.dev>");
    vi.stubEnv("RESEND_API_KEY", "re_aunque-exista-no-se-usa");

    const result = await sendEmail({ to: "maria@example.com", subject: "Prueba", title: "Hola", body: "<p>x</p>" });
    expect(result).toEqual({ id: "gmail-id-1" });
    expect(nodemailer.createTransport).toHaveBeenCalledTimes(1);
    const cfg = vi.mocked(nodemailer.createTransport).mock.calls[0][0] as Record<string, any>;
    expect(cfg.host).toBe("smtp.gmail.com");
    expect(cfg.port).toBe(465);
    expect(cfg.secure).toBe(true);
    expect(cfg.auth).toEqual({ user: "gisele@gmail.com", pass: "pass-de-prueba" });

    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const mail = sendMailMock.mock.calls[0][0] as Record<string, any>;
    expect(mail.to).toBe("maria@example.com");
    expect(mail.subject).toBe("Prueba");
    expect(mail.html).toContain("/logo-email.png");
    expect(mail.from).toBe("GM Nails Studio <gisele@gmail.com>");
    expect(mail.replyTo).toBe("gisele@gmail.com");
    expect(vi.mocked(Resend)).not.toHaveBeenCalled();
  });

  it("si sendMail rechaza, lanza Error sin filtrar la contraseña", async () => {
    vi.stubEnv("GMAIL_USER", "gisele@gmail.com");
    vi.stubEnv("GMAIL_APP_PASSWORD", "secreto-super-sensible");
    sendMailMock.mockRejectedValueOnce(new Error("Invalid login: 535-5.7.8 Username and Password not accepted"));
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(sendEmail({ to: "x@example.com", subject: "s", title: "t", body: "b" })).rejects.toThrow(/^No se pudo enviar el email: Invalid login/);
    const todo = errSpy.mock.calls.flat().join(" ") ;
    expect(todo).not.toContain("secreto-super-sensible");
  });
});

describe("sendEmail con Resend", () => {
  it("sin Gmail pero con RESEND_API_KEY usa Resend como antes", async () => {
    vi.stubEnv("GMAIL_USER", "");
    vi.stubEnv("GMAIL_APP_PASSWORD", "");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "GM Nails <turnos@example.com>");
    const result = await sendEmail({ to: "maria@example.com", subject: "s", title: "t", body: "b" });
    expect(result).toEqual({ id: "mocked" });
    expect(vi.mocked(Resend)).toHaveBeenCalledTimes(1);
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });
});