import { sql } from "@/lib/db";
import { getContactSettings, getSetting, getNumberSetting } from "@/lib/settings";
import {
  saveSettings, addGalleryImage, deleteGalleryImage, moveGalleryImage,
  saveTestimonial, deleteTestimonial,
} from "../actions";

export const dynamic = "force-dynamic";

export default async function ContenidoPage() {
  const [settings, gallery, testimonials, minNotice, maxDays, cashDiscount] = await Promise.all([
    getContactSettings(),
    sql`SELECT * FROM gallery_images ORDER BY sort_order, id`,
    sql`SELECT * FROM testimonials ORDER BY id`,
    getSetting("min_notice_hours", 0),
    getSetting("max_days_ahead", 60),
    getNumberSetting("cash_discount_percent", 20),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-2xl text-purple-700 font-semibold">Contenido del sitio</h1>

      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-4">Datos del sitio y «Sobre mí»</h2>
        <form action={saveSettings} className="grid sm:grid-cols-2 gap-3 text-sm">
          <Field label="WhatsApp (visible)" name="whatsapp" defaultValue={settings.whatsapp} />
          <Field label="Link de WhatsApp" name="whatsapp_link" defaultValue={settings.whatsapp_link} />
          <Field label="Email" name="email" defaultValue={settings.email} />
          <Field label="Dirección" name="address" defaultValue={settings.address} />
          <Field label="Horario (texto)" name="hours" defaultValue={settings.hours} />
          <Field label="Instagram (visible)" name="instagram" defaultValue={settings.instagram} />
          <Field label="URL de Instagram" name="instagram_url" defaultValue={settings.instagram_url} />
          <Field label="Anticipación mínima (horas)" name="min_notice_hours" type="number" defaultValue={String(minNotice)} />
          <Field label="Máximo de días a futuro" name="max_days_ahead" type="number" defaultValue={String(maxDays)} />
          <div>
            <label htmlFor="cash_discount_percent" className="block text-xs text-ink/70 mb-1">Descuento por pago en efectivo (%)</label>
            <input id="cash_discount_percent" name="cash_discount_percent" type="number" min={0} max={90} step={1}
              defaultValue={String(cashDiscount)} className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
            <p className="text-xs text-ink/70 mt-1">Poné 0 para desactivarlo.</p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="about_text" className="block text-xs text-ink/70 mb-1">Texto de «Sobre mí»</label>
            <textarea id="about_text" name="about_text" rows={4} defaultValue={settings.about_text}
              className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tolerance_policy" className="block text-xs text-ink/70 mb-1">Política de tolerancia</label>
            <textarea id="tolerance_policy" name="tolerance_policy" rows={3} defaultValue={settings.tolerance_policy}
              className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="about_photo" className="block text-xs text-ink/70 mb-1">
              Foto de «Sobre mí» {settings.about_photo ? "(ya hay una cargada: subí otra para reemplazarla)" : "(si no hay, se muestra el logo)"}
            </label>
            <input id="about_photo" name="about_photo" type="file" accept="image/jpeg,image/png,image/webp"
              className="w-full text-sm" />
            <p className="text-xs text-ink/70 mt-1">jpeg, png o webp, hasta 4 MB. Si tu foto pesa más, achicala antes de subirla.</p>
          </div>
          <div className="sm:col-span-2">
            <button className="px-5 py-2 rounded-full bg-purple-700 text-white">Guardar datos</button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-4">Galería</h2>
        {gallery.length === 0 && <p className="text-sm text-ink/70 mb-4">Todavía no hay fotos. La sección no se muestra en el sitio hasta que subas alguna.</p>}
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {gallery.map((img) => (
            <li key={img.id} className="border border-lilac-100 rounded-xl overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.image_url} alt={img.caption || "Foto de galería"} className="w-full aspect-square object-cover" />
              <div className="p-2 text-xs flex items-center gap-1">
                <span className="flex-1 truncate">{img.caption}</span>
                <form action={moveGalleryImage}><input type="hidden" name="id" value={img.id} /><input type="hidden" name="dir" value="up" /><button aria-label="Mover antes" className="px-1">←</button></form>
                <form action={moveGalleryImage}><input type="hidden" name="id" value={img.id} /><input type="hidden" name="dir" value="down" /><button aria-label="Mover después" className="px-1">→</button></form>
                <form action={deleteGalleryImage}><input type="hidden" name="id" value={img.id} /><button className="text-red-700 px-1" aria-label="Borrar foto">✕</button></form>
              </div>
            </li>
          ))}
        </ul>
        <form action={addGalleryImage} className="flex flex-wrap gap-2 items-end text-sm">
          <div>
            <label htmlFor="gal-img" className="block text-xs text-ink/70 mb-1">Imagen (jpeg, png o webp, hasta 4 MB). Si tu foto pesa más, achicala antes de subirla.</label>
            <input id="gal-img" type="file" name="image" required accept="image/jpeg,image/png,image/webp" />
          </div>
          <div>
            <label htmlFor="gal-cap" className="block text-xs text-ink/70 mb-1">Epígrafe (opcional)</label>
            <input id="gal-cap" type="text" name="caption" maxLength={200} className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          </div>
          <button className="px-4 py-1.5 rounded-full bg-purple-700 text-white">Subir</button>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <h2 className="font-medium text-lg mb-4">Testimonios</h2>
        <ul className="space-y-3 mb-5">
          {testimonials.map((t) => (
            <li key={t.id} className="border border-lilac-100 rounded-xl p-3">
              <details>
                <summary className="cursor-pointer text-sm">
                  <span className="font-medium">{t.author}</span>{" "}
                  <span className="text-ink/60">— {t.text.slice(0, 60)}…</span>
                  {!t.active && <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-ink/10">Inactivo</span>}
                </summary>
                <form action={saveTestimonial} className="grid gap-2 mt-3 text-sm">
                  <input type="hidden" name="id" value={t.id} />
                  <input name="author" required maxLength={100} defaultValue={t.author} aria-label="Autor"
                    className="rounded-lg border border-lilac-300 px-2 py-1.5" />
                  <textarea name="text" required rows={2} maxLength={500} defaultValue={t.text} aria-label="Texto"
                    className="rounded-lg border border-lilac-300 px-2 py-1.5" />
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1">Estrellas
                      <input name="rating" type="number" min={1} max={5} defaultValue={t.rating} className="w-14 rounded-lg border border-lilac-300 px-2 py-1" />
                    </label>
                    <label className="flex items-center gap-1">
                      <input type="checkbox" name="active" defaultChecked={t.active} /> Activo
                    </label>
                    <button className="px-3 py-1 rounded-full bg-purple-700 text-white">Guardar</button>
                    <button formAction={deleteTestimonial} className="px-3 py-1 rounded-full border border-red-300 text-red-700">Borrar</button>
                  </div>
                </form>
              </details>
            </li>
          ))}
        </ul>
        <form action={saveTestimonial} className="grid gap-2 text-sm border-t border-lilac-100 pt-4">
          <p className="font-medium">Nuevo testimonio</p>
          <input name="author" required maxLength={100} placeholder="Autora" aria-label="Autora"
            className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          <textarea name="text" required rows={2} maxLength={500} placeholder="Texto" aria-label="Texto"
            className="rounded-lg border border-lilac-300 px-2 py-1.5" />
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1">Estrellas
              <input name="rating" type="number" min={1} max={5} defaultValue={5} className="w-14 rounded-lg border border-lilac-300 px-2 py-1" />
            </label>
            <label className="flex items-center gap-1"><input type="checkbox" name="active" defaultChecked /> Activo</label>
            <button className="px-3 py-1 rounded-full bg-purple-700 text-white">Agregar</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Field({ label, name, defaultValue, type = "text" }: { label: string; name: string; defaultValue: string; type?: string }) {
  return (
    <div>
      <label htmlFor={name} className="block text-xs text-ink/70 mb-1">{label}</label>
      <input id={name} name={name} type={type} defaultValue={defaultValue} maxLength={300}
        className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
    </div>
  );
}
