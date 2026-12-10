import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const src = "assets/logo.jpg";
await mkdir("public", { recursive: true });

// Logo optimizado para el hero (webp + png fallback)
await sharp(src).resize(800, 800, { fit: "inside" }).webp({ quality: 88 }).toFile("public/logo.webp");
await sharp(src).resize(800, 800, { fit: "inside" }).png({ compressionLevel: 9 }).toFile("public/logo.png");
// Logo chico para navbar/footer
await sharp(src).resize(192, 192, { fit: "inside" }).webp({ quality: 85 }).toFile("public/logo-sm.webp");
// Favicon
await sharp(src).resize(64, 64).png().toFile("public/icon.png");
await sharp(src).resize(180, 180).png().toFile("public/apple-icon.png");
// OG image 1200x630 con fondo lila
await sharp({
  create: { width: 1200, height: 630, channels: 3, background: "#F0E9F8" },
})
  .composite([{ input: await sharp(src).resize(520, 520).png().toBuffer(), gravity: "center" }])
  .jpeg({ quality: 88 })
  .toFile("public/og-image.jpg");
console.log("Logo optimizado: public/logo.webp, logo.png, logo-sm.webp, icon.png, apple-icon.png, og-image.jpg");
