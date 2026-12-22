import Image from "next/image";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import BookingFlow from "@/components/BookingFlow";
import MyAppointmentBanner from "@/components/MyAppointmentBanner";
import Gallery from "@/components/Gallery";
import { sql } from "@/lib/db";
import { getContactSettings, getNumberSetting } from "@/lib/settings";
import { formatARS } from "@/lib/format";
import { cashPrice } from "@/lib/pricing";

export const revalidate = 60;

export default async function Home() {
  const [services, testimonials, gallery, settings, cashDiscount] = await Promise.all([
    sql`SELECT id, name, description, duration_min, price_ars FROM services WHERE active ORDER BY sort_order, id`,
    sql`SELECT id, author, text, rating FROM testimonials WHERE active ORDER BY id`,
    sql`SELECT id, image_url, caption FROM gallery_images ORDER BY sort_order, id`,
    getContactSettings(),
    getNumberSetting("cash_discount_percent", 20),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BeautySalon",
    name: "GM Nails Studio",
    description: "Manicuría y pedicuría en Tandil. Uñas que inspiran, detalles que enamoran.",
    founder: { "@type": "Person", name: "Gisele Morazzo" },
    address: {
      "@type": "PostalAddress",
      streetAddress: "Las Heras 970, Local 1",
      addressLocality: "Tandil",
      addressRegion: "Buenos Aires",
      addressCountry: "AR",
    },
    email: settings.email,
    telephone: settings.whatsapp,
    openingHours: "Mo-Sa 09:00-14:00",
    sameAs: [settings.instagram_url],
  };

  const mapsQuery = encodeURIComponent(settings.address);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Navbar />
      <main className="overflow-x-hidden">
        {/* Hero */}
        <section id="inicio" className="relative min-h-[92vh] flex items-center justify-center bg-lilac-50 pt-16">
          <div className="watercolor-blob w-72 h-72 bg-lilac-300 -top-10 -left-16" aria-hidden="true" />
          <div className="watercolor-blob w-80 h-80 bg-teal-300 top-1/3 -right-20" aria-hidden="true" />
          <div className="watercolor-blob w-64 h-64 bg-lilac-300 bottom-0 left-1/3" aria-hidden="true" />
          <div className="relative text-center px-4 py-16 max-w-2xl mx-auto">
            <Image
              src="/logo.webp"
              alt="Logo de GM Nails Studio: círculo dorado con acuarela lila y turquesa y las letras GM"
              width={320}
              height={320}
              priority
              className="mx-auto w-56 sm:w-72 h-auto rounded-full shadow-lg shadow-lilac-300/50"
            />
            <h1 className="font-serif text-3xl sm:text-4xl text-ink mt-3 font-semibold">GM Nails Studio - Tandil</h1>
            <div className="gold-rule my-5" aria-hidden="true" />
            <p className="text-lg text-ink/80 italic">Uñas que inspiran, detalles que enamoran.</p>
            {cashDiscount > 0 && (
              <p className="mt-2 text-sm text-purple-700/80">{cashDiscount}% de descuento abonando en efectivo</p>
            )}
            <a
              href="#turnos"
              className="inline-block mt-8 px-8 py-3 rounded-full bg-purple-700 text-white font-medium hover:bg-purple-500 active:bg-purple-500 md:transition-colors select-none [-webkit-touch-callout:none] transform-gpu isolate"
            >
              Reservar turno
            </a>
            <MyAppointmentBanner />
          </div>
        </section>

        {/* Sobre mí */}
        <section id="sobre-mi" className="relative py-20 px-4">
          <div className="watercolor-blob w-64 h-64 bg-teal-300 top-10 -left-24" aria-hidden="true" />
          <div className="max-w-3xl mx-auto text-center relative">
            <h2 className="font-serif text-3xl text-purple-700 font-semibold">Sobre mí</h2>
            <div className="gold-rule my-5" aria-hidden="true" />
            {settings.about_photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.about_photo}
                alt="Gisele Morazzo en su estudio"
                className="w-48 h-48 object-cover rounded-full mx-auto border-2 border-gold"
              />
            ) : (
              <Image
                src="/gm-about.png"
                alt="Gisele Morazzo"
                width={160}
                height={160}
                className="mx-auto rounded-full border border-lilac-300"
              />
            )}
            <p className="mt-6 text-lg leading-relaxed text-ink/85 whitespace-pre-line">{settings.about_text}</p>
          </div>
        </section>

        {/* Servicios */}
        <section id="servicios" className="relative py-20 px-4 bg-lilac-50">
          <div className="watercolor-blob w-72 h-72 bg-lilac-300 bottom-0 -right-24" aria-hidden="true" />
          <div className="max-w-4xl mx-auto relative">
            <h2 className="font-serif text-3xl text-purple-700 font-semibold text-center">Servicios</h2>
            <div className="gold-rule my-5" aria-hidden="true" />
            {cashDiscount > 0 && (
              <p className="text-center">
                <span className="inline-block rounded-full bg-teal-300/30 text-purple-700 text-sm font-medium px-4 py-1">
                  {cashDiscount}% de descuento abonando en efectivo
                </span>
              </p>
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">
              {services.map((s) => (
                <article key={s.id} className="rounded-2xl bg-white border border-lilac-100 p-5 flex flex-col">
                  <h3 className="font-serif text-xl text-ink font-semibold">{s.name}</h3>
                  <p className="text-sm text-ink/75 mt-2 flex-1">{s.description}</p>
                  <div className="mt-4 pt-3 border-t border-gold/50 flex justify-between items-baseline gap-2 text-sm">
                    <span className="text-ink/70">{s.duration_min} min</span>
                    <span className="text-right">
                      <span className="font-medium text-purple-700">{formatARS(s.price_ars)}</span>
                      {cashDiscount > 0 && cashPrice(s.price_ars, cashDiscount) !== null && (
                        <span className="block text-xs text-teal-600 font-medium">
                          {formatARS(cashPrice(s.price_ars, cashDiscount))} en efectivo
                        </span>
                      )}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Turnos */}
        <section id="turnos" className="relative py-20 px-4">
          <div className="watercolor-blob w-64 h-64 bg-teal-300 top-0 -right-16" aria-hidden="true" />
          <div className="max-w-3xl mx-auto relative">
            <h2 className="font-serif text-3xl text-purple-700 font-semibold text-center">Reservá tu turno</h2>
            <div className="gold-rule my-5" aria-hidden="true" />
            <p className="text-center text-ink/75 mb-8">
              Elegí el servicio, el día y el horario que te quede mejor. Tu solicitud queda pendiente
              hasta que la confirmemos.
            </p>
            <BookingFlow services={services as never} policy={settings.tolerance_policy} cashDiscountPercent={cashDiscount} />
          </div>
        </section>

        {/* Galería */}
        {gallery.length > 0 && (
          <section id="galeria" className="relative py-20 px-4 bg-lilac-50">
            <div className="max-w-4xl mx-auto">
              <h2 className="font-serif text-3xl text-purple-700 font-semibold text-center">Galería</h2>
              <div className="gold-rule my-5" aria-hidden="true" />
              <Gallery images={gallery as never} />
            </div>
          </section>
        )}

        {/* Instagram */}
        <section className="py-14 px-4 text-center">
          <p className="font-script text-4xl text-purple-700">Seguinos en Instagram</p>
          <a
            href={settings.instagram_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 mt-5 px-6 py-3 rounded-full border-2 border-gold text-ink hover:bg-lilac-100 transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
            </svg>
            {settings.instagram}
          </a>
        </section>

        {/* Testimonios */}
        {testimonials.length > 0 && (
          <section id="testimonios" className="relative py-20 px-4 bg-lilac-50">
            <div className="watercolor-blob w-64 h-64 bg-lilac-300 top-6 -left-20" aria-hidden="true" />
            <div className="max-w-3xl mx-auto relative">
              <h2 className="font-serif text-3xl text-purple-700 font-semibold text-center">Testimonios</h2>
              <div className="gold-rule my-5" aria-hidden="true" />
              <div className="grid sm:grid-cols-3 gap-4 mt-8">
                {testimonials.map((t) => (
                  <figure key={t.id} className="rounded-2xl bg-white border border-lilac-100 p-5">
                    <div className="text-gold" aria-label={`${t.rating} de 5 estrellas`}>
                      {"★".repeat(t.rating)}{"☆".repeat(5 - t.rating)}
                    </div>
                    <blockquote className="mt-3 text-sm text-ink/85 leading-relaxed">“{t.text}”</blockquote>
                    <figcaption className="mt-3 text-sm font-medium text-purple-700">{t.author}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Contacto */}
        <section id="contacto" className="relative py-20 px-4">
          <div className="watercolor-blob w-72 h-72 bg-teal-300 bottom-0 -left-24" aria-hidden="true" />
          <div className="max-w-4xl mx-auto relative">
            <h2 className="font-serif text-3xl text-purple-700 font-semibold text-center">Contacto</h2>
            <div className="gold-rule my-5" aria-hidden="true" />
            <div className="grid md:grid-cols-2 gap-8 mt-8">
              <div className="space-y-4">
                <p><span className="font-medium text-purple-700">Dirección:</span> {settings.address}</p>
                <p><span className="font-medium text-purple-700">Horario:</span> {settings.hours}</p>
                <p>
                  <span className="font-medium text-purple-700">Email:</span>{" "}
                  <a href={`mailto:${settings.email}`} className="underline decoration-gold">{settings.email}</a>
                </p>
                <p>
                  <span className="font-medium text-purple-700">WhatsApp:</span>{" "}
                  <a href={settings.whatsapp_link} target="_blank" rel="noopener noreferrer" className="underline decoration-gold">
                    {settings.whatsapp}
                  </a>
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={settings.whatsapp_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-6 py-3 rounded-full bg-teal-500 text-white font-medium hover:opacity-90 transition-opacity"
                  >
                    Escribinos por WhatsApp
                  </a>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-6 py-3 rounded-full border-2 border-purple-700 text-purple-700 font-medium hover:bg-lilac-100 transition-colors"
                  >
                    Cómo llegar
                  </a>
                </div>
              </div>
              <iframe
                title={`Mapa de ${settings.address}`}
                src={`https://www.google.com/maps?q=${mapsQuery}&output=embed`}
                className="w-full h-72 rounded-2xl border border-lilac-100"
                loading="lazy"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-ink text-lilac-100 px-4 py-10 text-center text-sm">
        <div className="flex justify-center gap-6 mb-4">
          <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" className="hover:text-gold transition-colors">
            Instagram {settings.instagram}
          </a>
          <a href={settings.whatsapp_link} target="_blank" rel="noopener noreferrer" className="hover:text-gold transition-colors">
            WhatsApp
          </a>
        </div>
        <p className="max-w-xl mx-auto text-lilac-100/75">
          Política de tolerancia: {settings.tolerance_policy}
        </p>
        <div className="flex justify-center gap-6 mt-4">
          <Link href="/privacidad" className="hover:text-gold transition-colors">
            Política de privacidad
          </Link>
          <Link href="/terminos" className="hover:text-gold transition-colors">
            Términos y condiciones
          </Link>
        </div>
        <p className="mt-4 text-lilac-100/60">© {new Date().getFullYear()} GM Nails Studio · Tandil, Buenos Aires</p>
        <p className="mt-2 text-lilac-100/60">
          <a
            href={`mailto:nico89kiev@gmail.com?subject=${encodeURIComponent("Necesito presupuesto para mi web")}`}
            className="hover:text-gold transition-colors"
          >
            Desarrollado por NG
          </a>
        </p>
      </footer>
    </>
  );
}
