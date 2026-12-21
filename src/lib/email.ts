import { Resend } from "resend";
import nodemailer from "nodemailer";
import { siteBaseUrl } from "./site";

function brandHtml(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#F8F5FC;font-family:Georgia,serif;">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px;">
    <div style="text-align:center;padding:16px 0;border-bottom:1px solid #C9A878;">
      <img src="${siteBaseUrl()}/logo-email.png" width="72" height="72" alt="GM Nails Studio" style="display:block;margin:0 auto 8px;border-radius:50%;border:0;" />
      <span style="font-size:28px;color:#5E4690;">GM</span>
      <span style="font-size:18px;color:#5FB3AC;font-style:italic;"> Nails Studio</span>
    </div>
    <h1 style="color:#2A1F3D;font-size:22px;">${title}</h1>
    <div style="color:#2A1F3D;font-size:15px;line-height:1.6;">${body}</div>
    <p style="color:#8B6BB8;font-size:12px;margin-top:32px;border-top:1px solid #C9A878;padding-top:12px;">
      GM Nails Studio · Las Heras 970, Local 1, Tandil · Uñas que inspiran, detalles que enamoran.
    </p>
  </div></body></html>`;
}

// Gmail reescribe el remitente a la cuenta autenticada: EMAIL_FROM solo aporta el nombre
// visible si su dominio no es de Google (p.ej. onboarding@resend.dev no sirve como from SMTP)
export function smtpFrom(gmailUser: string, emailFrom?: string): string {
  if (emailFrom) {
    const domain = emailFrom.match(/@([^>]+)>?$/)?.[1]?.toLowerCase() ?? "";
    if (domain === "gmail.com" || domain === "googlemail.com") return emailFrom;
  }
  return `GM Nails Studio <${gmailUser}>`;
}

export async function sendEmail(opts: { to: string; subject: string; title: string; body: string }) {
  const html = brandHtml(opts.title, opts.body);
  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  if (gmailUser && gmailPass) {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailPass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    try {
      const info = await transporter.sendMail({
        from: smtpFrom(gmailUser, process.env.EMAIL_FROM),
        replyTo: gmailUser,
        to: opts.to,
        subject: opts.subject,
        html,
      });
      return { id: info.messageId };
    } catch (err) {
      const e = err as { message?: string; code?: string };
      const message = e.message ?? e.code ?? "error desconocido";
      console.error(`Error de Gmail SMTP al enviar a ${opts.to}:`, message);
      throw new Error(`No se pudo enviar el email: ${message}`);
    }
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email dev] Para: ${opts.to} · Asunto: ${opts.subject}\n${html}`);
    return { id: "dev-logged" };
  }
  const resend = new Resend(key);
  const from = process.env.EMAIL_FROM ?? "GM Nails Studio <turnos@gmnails.example>";
  const { data, error } = await resend.emails.send({ from, to: opts.to, subject: opts.subject, html });
  if (error) {
    console.error(`Error de Resend al enviar a ${opts.to}:`, error);
    throw new Error(`No se pudo enviar el email: ${error.message ?? "error desconocido"}`);
  }
  return data;
}
