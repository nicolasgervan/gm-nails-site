import http from "node:http";

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;
if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
  console.error("Faltan GOOGLE_CLIENT_ID y/o GOOGLE_CLIENT_SECRET en .env.local");
  process.exit(1);
}

const PORT = 53682;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/oauth2callback`;

const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
authUrl.searchParams.set("client_id", GOOGLE_CLIENT_ID);
authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("scope", "https://www.googleapis.com/auth/calendar.events");
authUrl.searchParams.set("access_type", "offline");
authUrl.searchParams.set("prompt", "consent");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (url.pathname !== "/oauth2callback") return void res.writeHead(404).end();
  const code = url.searchParams.get("code");
  if (!code) {
    res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
    res.end("No llegó el código de autorización");
    return;
  }
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
      }).toString(),
    });
    const data = await tokenRes.json();
    if (!tokenRes.ok || !data.refresh_token) {
      console.error("Error al canjear el código:", JSON.stringify(data));
      res.writeHead(500, { "Content-Type": "text/html; charset=utf-8" });
      res.end("Hubo un error, mirá la terminal");
    } else {
      console.log("\n¡Listo! Tu refresh token es:\n");
      console.log(data.refresh_token);
      console.log("\nGuardalo como GOOGLE_REFRESH_TOKEN en .env.local y en las variables de entorno de Vercel.\n");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end("<html><body style='font-family:sans-serif;text-align:center;padding:3rem'><h1>Listo, podés cerrar esta pestaña</h1></body></html>");
    }
  } catch (e) {
    console.error("Error al canjear el código:", e);
    res.writeHead(500, { "Content-Type": "text/html; charset=utf-8" });
    res.end("Hubo un error, mirá la terminal");
  } finally {
    server.close();
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("\nAbrí esta URL en tu navegador y aceptá los permisos:\n");
  console.log(authUrl.toString());
  console.log("");
});
