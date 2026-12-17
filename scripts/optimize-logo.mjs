import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const src = "assets/logo.jpg";
await mkdir("public", { recursive: true });

// El aro dorado casi toca el borde de la imagen: la máscara circular usa radio = ancho/2,
// igual al recorte que hace el CSS con rounded-full, pero con transparencia real en las esquinas
function circleMask(size) {
  return Buffer.from(
    `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="white"/></svg>`
  );
}

function circular(input, size) {
  return sharp(input)
    .resize(size, size, { fit: "inside" })
    .composite([{ input: circleMask(size), blend: "dest-in" }]);
}

// Logo optimizado para el hero (webp + png fallback)
await circular(src, 800).webp({ quality: 88 }).toFile("public/logo.webp");
await circular(src, 800).png({ compressionLevel: 9 }).toFile("public/logo.png");
// Logo chico para navbar/footer
await circular(src, 192).webp({ quality: 85 }).toFile("public/logo-sm.webp");
// Logo para el encabezado de los emails
await circular(src, 144).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile("public/logo-email.png");
// Favicon
await sharp(src).resize(64, 64).png().toFile("public/icon.png");
await sharp(src).resize(180, 180).png().toFile("public/apple-icon.png");
// OG image 1200x630 con fondo lila
await sharp({
  create: { width: 1200, height: 630, channels: 3, background: "#F0E9F8" },
})
  .composite([{ input: await circular(src, 520).png().toBuffer(), gravity: "center" }])
  .jpeg({ quality: 88 })
  .toFile("public/og-image.jpg");
console.log("Logo optimizado: public/logo.webp, logo.png, logo-sm.webp, logo-email.png, icon.png, apple-icon.png, og-image.jpg");
