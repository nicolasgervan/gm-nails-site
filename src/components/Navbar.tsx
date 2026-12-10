"use client";

import { useState } from "react";
import Image from "next/image";

const links = [
  ["inicio", "Inicio"],
  ["sobre-mi", "Sobre mí"],
  ["servicios", "Servicios"],
  ["turnos", "Turnos"],
  ["galeria", "Galería"],
  ["testimonios", "Testimonios"],
  ["contacto", "Contacto"],
] as const;

export default function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-white/85 backdrop-blur border-b border-lilac-100">
      <nav className="max-w-5xl mx-auto flex items-center justify-between px-4 py-2" aria-label="Navegación principal">
        <a href="#inicio" className="flex items-center gap-2">
          <Image src="/logo-sm.webp" alt="GM Nails Studio" width={40} height={40} className="rounded-full" />
          <span className="font-serif text-lg text-purple-700 font-semibold">GM Nails Studio</span>
        </a>
        <button
          type="button"
          className="md:hidden p-2 text-purple-700"
          aria-expanded={open}
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          onClick={() => setOpen(!open)}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
        <ul className="hidden md:flex gap-5 text-sm">
          {links.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="text-ink hover:text-purple-700 transition-colors">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {open && (
        <ul className="md:hidden bg-white border-t border-lilac-100 px-4 py-2">
          {links.map(([id, label]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={() => setOpen(false)}
                className="block py-3 text-ink border-b border-lilac-50 last:border-0"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
