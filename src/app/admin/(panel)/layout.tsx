import Link from "next/link";
import { sql } from "@/lib/db";
import { logoutAction } from "../login/actions";

export const dynamic = "force-dynamic";

const navItems = [
  ["/admin/turnos", "Turnos"],
  ["/admin/disponibilidad", "Disponibilidad"],
  ["/admin/clientas", "Clientas"],
  ["/admin/servicios", "Servicios"],
  ["/admin/contenido", "Contenido"],
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-lilac-50">
      <AdminHeader />
      <main className="max-w-5xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}

async function AdminHeader() {
  const pending = await sql`SELECT count(*)::int AS n FROM appointments WHERE status = 'pending'`;
  const count = pending[0]?.n ?? 0;
  return (
    <header className="bg-white border-b border-lilac-100 sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/admin/turnos" className="font-serif font-semibold text-purple-700">GM Admin</Link>
        <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Navegación del panel">
          {navItems.map(([href, label]) => (
            <Link key={href} href={href} className="text-ink hover:text-purple-700">
              {label}
              {label === "Turnos" && count > 0 && (
                <span className="ml-1 inline-block px-1.5 py-0.5 rounded-full bg-purple-700 text-white text-xs" aria-label={`${count} turnos pendientes`}>
                  {count}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex gap-3 text-sm">
          <Link href="/" className="text-ink/70 hover:text-purple-700">Ver sitio</Link>
          <form action={logoutAction}>
            <button type="submit" className="text-ink/70 hover:text-red-700">Salir</button>
          </form>
        </div>
      </div>
    </header>
  );
}
