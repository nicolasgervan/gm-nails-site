import type { Metadata } from "next";
import { Cormorant_Garamond, Jost, Allura } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-cormorant",
});
const jost = Jost({ subsets: ["latin"], variable: "--font-jost" });
const allura = Allura({ subsets: ["latin"], variable: "--font-allura", weight: "400" });

const title = "GM Nails Studio · Manicuría y pedicuría en Tandil";
const description =
  "GM Nails Studio de Gisele Morazzo: manicuría, esmaltado semipermanente, soft gel y pedicuría en Tandil. Uñas que inspiran, detalles que enamoran.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title,
  description,
  openGraph: {
    title,
    description,
    images: ["/og-image.jpg"],
    locale: "es_AR",
    type: "website",
  },
  icons: { icon: "/icon.png", apple: "/apple-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <body className={`${cormorant.variable} ${jost.variable} ${allura.variable}`}>
        {children}
      </body>
    </html>
  );
}
