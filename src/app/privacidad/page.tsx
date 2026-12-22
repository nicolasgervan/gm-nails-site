import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de privacidad · GM Nails Studio",
  description: "Cómo GM Nails Studio recopila, usa y protege tus datos personales al reservar un turno.",
};

const actualizacion = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" }).format(new Date());

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-serif text-xl text-purple-700 font-semibold mt-8 mb-2">{title}</h2>
      <div className="text-ink/80 leading-relaxed space-y-3">{children}</div>
    </section>
  );
}

export default function Privacidad() {
  return (
    <main className="bg-lilac-50 min-h-screen px-4 py-16">
      <div className="max-w-2xl mx-auto">
        <h1 className="font-serif text-3xl text-ink font-semibold">Política de privacidad</h1>
        <div className="gold-rule my-5" aria-hidden="true" />
        <p className="text-sm text-ink/60">Última actualización: {actualizacion}</p>

        <Section title="Quiénes somos">
          <p>
            GM Nails Studio, Las Heras 970, Local 1, Tandil, Buenos Aires, Argentina.
            Contacto: <a href="mailto:giigii.morazzo@gmail.com" className="text-purple-700 underline">giigii.morazzo@gmail.com</a>.
          </p>
        </Section>

        <Section title="Qué datos recopilamos">
          <p>
            Al pedir un turno, recopilamos tu nombre, teléfono (WhatsApp), email y las notas opcionales
            que escribas, más el servicio y el horario elegidos.
          </p>
        </Section>

        <Section title="Para qué los usamos">
          <p>
            Los usamos para gestionar tu turno, contactarte para confirmarlo o reprogramarlo y enviarte
            la confirmación y recordatorios. Guardamos tus datos de contacto en nuestra agenda de
            clientas para gestionar tus turnos futuros; podés pedir que los eliminemos cuando quieras.
            No usamos tus datos para publicidad ni los vendemos o
            cedemos a terceros.
          </p>
        </Section>

        <Section title="Google Calendar">
          <p>
            Cuando confirmamos un turno creamos un evento en el calendario de GM Nails Studio e invitamos
            a tu email para que recibas la confirmación y los recordatorios de Google. Solo usamos el
            acceso a Google Calendar para crear y eliminar esos eventos de turnos; no leemos otros
            eventos ni datos de tu cuenta de Google.
          </p>
          <p>
            El uso de la información recibida de las APIs de Google se ajusta a la{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-purple-700 underline"
            >
              Política de datos de usuario de los servicios de las APIs de Google
            </a>
            , incluidos los requisitos de uso limitado.
          </p>
        </Section>

        <Section title="Dónde se guardan y con quién se comparten">
          <p>
            Los datos se guardan en una base de datos alojada en Neon y el sitio se aloja en Vercel,
            proveedores de infraestructura que los procesan por nuestra cuenta. Para el envío de emails
            y la invitación de calendario intervienen Google y, si está activo, Resend. No se comparten
            con ningún otro tercero.
          </p>
        </Section>

        <Section title="Cuánto tiempo los conservamos">
          <p>
            Los conservamos mientras sea necesario para gestionar tus turnos y el historial del salón.
            Podés pedir su eliminación en cualquier momento.
          </p>
        </Section>

        <Section title="Tus derechos">
          <p>
            Podés ejercer tus derechos de acceso, rectificación y eliminación escribiendo al email de
            contacto. La AAIP (Agencia de Acceso a la Información Pública) es el órgano de control de la
            Ley 25.326 de Protección de Datos Personales.
          </p>
        </Section>

        <p className="mt-10">
          <Link href="/" className="text-purple-700 underline hover:text-purple-500 transition-colors">
            Volver al inicio
          </Link>
        </p>
      </div>
    </main>
  );
}
