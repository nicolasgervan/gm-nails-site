import { chromium } from "playwright";

const exe = process.env.HOME + "/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const base = "http://localhost:3000";
const out = "/Users/nicolas.gervan/gm-nails-site/.screenshots";
const browser = await chromium.launch({ executablePath: exe });

// Home mobile 375
let ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
let page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${out}/home-375-hero.png` });
await page.evaluate(() => document.querySelector("#servicios")?.scrollIntoView());
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/home-375-servicios.png` });
await page.evaluate(() => document.querySelector("#turnos")?.scrollIntoView());
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/home-375-turnos.png` });
await page.evaluate(() => document.querySelector("#contacto")?.scrollIntoView());
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/home-375-contacto.png` });
// chequeo overflow horizontal
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
console.log("overflow horizontal mobile:", overflow);

// flujo de turnos mobile: elegir servicio
await page.evaluate(() => document.querySelector("#turnos")?.scrollIntoView());
const svcBtn = page.locator("#turnos button", { hasText: "Manicuría tradicional" }).first();
await svcBtn.click();
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/turnos-375-calendario.png` });
await ctx.close();

// Home desktop 1280 full
ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" });
await page.screenshot({ path: `${out}/home-1280-hero.png` });
await page.screenshot({ path: `${out}/home-1280-full.png`, fullPage: true });
const overflowD = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
console.log("overflow horizontal desktop:", overflowD);

// flujo completo en desktop: servicio -> dia -> horario -> formulario
const svc = page.locator("#turnos button", { hasText: "Pedicuría" }).first();
await svc.scrollIntoViewIfNeeded();
await svc.click();
await page.waitForTimeout(1200);
// click en el primer día habilitado
const dayBtn = page.locator("#turnos button:not([disabled])", { hasText: /^1[0-9]$|^2[0-9]$/ }).first();
await dayBtn.click();
await page.waitForTimeout(1200);
const slotBtn = page.locator("#turnos section[aria-label*='horario'] button").first();
if (await slotBtn.count()) {
  await slotBtn.click();
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector("#turnos")?.scrollIntoView());
  await page.screenshot({ path: `${out}/turnos-1280-form.png` });
} else {
  console.log("no slot button found");
}
await ctx.close();

// Admin login real
ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
page = await ctx.newPage();
await page.goto(`${base}/admin/login`);
await page.screenshot({ path: `${out}/admin-login.png` });
await page.fill("#email", "giigii.morazzo@gmail.com");
await page.fill("#password", process.env.ADMIN_DEV_PASSWORD ?? "");
await page.click("button[type=submit]");
await page.waitForURL(/admin\/turnos/, { timeout: 15000 });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}/admin-turnos.png` });
console.log("login admin OK, url:", page.url());

// Aprobar el primer turno pendiente
const approveBtn = page.locator("button", { hasText: "Aprobar" }).first();
if (await approveBtn.count()) {
  await approveBtn.click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/admin-turnos-aprobado.png` });
  console.log("turno aprobado");
} else {
  console.log("no hay botón aprobar");
}

// otras páginas admin
await page.goto(`${base}/admin/disponibilidad`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/admin-disponibilidad.png` });
await page.goto(`${base}/admin/servicios`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/admin-servicios.png` });
await page.goto(`${base}/admin/contenido`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/admin-contenido.png` });

// admin mobile
await ctx.close();
ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
page = await ctx.newPage();
await page.goto(`${base}/admin/login`);
await page.fill("#email", "giigii.morazzo@gmail.com");
await page.fill("#password", process.env.ADMIN_DEV_PASSWORD ?? "");
await page.click("button[type=submit]");
await page.waitForURL(/admin\/turnos/, { timeout: 15000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/admin-turnos-375.png` });

await browser.close();
console.log("screenshots listos");
