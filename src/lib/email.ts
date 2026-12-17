import { Resend } from "resend";

function emailAssetsBase(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url || url.includes("localhost") || url.includes("127.0.0.1")) return "https://gm-nails-site.vercel.app";
  return url.replace(/\/+$/, "");
}

function brandHtml(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#F8F5FC;font-family:Georgia,serif;">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px;">
    <div style="text-align:center;padding:16px 0;border-bottom:1px solid #C9A878;">
      <img src="${emailAssetsBase()}/logo-email.png" width="72" height="72" alt="GM Nails Studio" style="display:block;margin:0 auto 8px;border-radius:50%;border:0;" />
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

export async function sendEmail(opts: { to: string; subject: string; title: string; body: string }) {
  const html = brandHtml(opts.title, opts.body);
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
