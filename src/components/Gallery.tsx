"use client";

import { useState } from "react";

export default function Gallery({ images }: { images: { id: number; image_url: string; caption: string }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const current = active !== null ? images[active] : null;
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {images.map((img, i) => (
          <button
            key={img.id}
            type="button"
            onClick={() => setActive(i)}
            className="aspect-square overflow-hidden rounded-xl border border-lilac-100 bg-lilac-50 focus-visible:outline-purple-700"
            aria-label={img.caption ? `Ver foto: ${img.caption}` : "Ver foto de la galería"}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.image_url} alt={img.caption || "Trabajo de uñas de GM Nails Studio"} className="w-full h-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>
      {current && (
        <div
          className="fixed inset-0 z-[60] bg-ink/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setActive(null)}
        >
          <div className="max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.image_url} alt={current.caption || "Foto ampliada de la galería"} className="w-full rounded-2xl" />
            {current.caption && <p className="text-center text-white mt-3">{current.caption}</p>}
            <button
              type="button"
              onClick={() => setActive(null)}
              className="mt-4 mx-auto block px-5 py-2 rounded-full bg-white text-ink text-sm"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
