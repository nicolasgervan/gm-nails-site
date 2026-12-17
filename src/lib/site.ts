export function siteBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url || url.includes("localhost") || url.includes("127.0.0.1")) return "https://gm-nails-site.vercel.app";
  return url.replace(/\/+$/, "");
}
