import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Términos y condiciones · GM Nails Studio",
  description: "Condiciones de uso del sitio y del sistema de reserva de turnos de GM Nails Studio.",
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

export default function Terminos() {
  return (
    <main className="bg-lilac-50 min-h-screen px-4 py-16">
      <div className="max-w-2xl mx-auto">
        <h1 className="font-serif text-3xl text-ink font-semibold">Términos y condiciones</h1>
        <div className="gold-rule my-5" aria-hidden="true" />
        <p className="text-sm text-ink/60">Última actualización: {actualizacion}</p>

        <Section title="Uso del sitio">
          <p>
            Este sitio permite solicitar turnos para los servicios de GM Nails Studio. La solicitud
            queda pendiente hasta que el salón la confirme.
          </p>
        </Section>

        <Section title="Turnos">
          <p>
            El turno se considera confirmado solo cuando el salón lo confirma por WhatsApp, email o
            invitación de calendario. El salón puede rechazar o reprogramar una solicitud, por ejemplo
            por superposición de horarios o fuerza mayor. Si no podés asistir, te pedimos avisar con
            anticipación para liberar el horario.
          </p>
        </Section>

        <Section title="Precios">
          <p>
            Los valores publicados en el sitio son orientativos y pueden cambiar sin previo aviso. El
            precio vigente es el que se informa al momento de confirmar el turno.
          </p>
        </Section>

        <Section title="Propiedad intelectual">
          <p>
            Los contenidos, textos e imágenes de este sitio pertenecen a GM Nails Studio y no pueden
            reproducirse sin autorización.
          </p>
        </Section>

        <Section title="Limitación de responsabilidad">
          <p>
            Hacemos nuestro mejor esfuerzo para que el sitio y el sistema de turnos funcionen
            correctamente, pero no garantizamos disponibilidad continua ni ausencia de errores. Si algo
            falla con tu reserva, escribinos y lo resolvemos.
          </p>
        </Section>

        <Section title="Contacto">
          <p>
            Cualquier consulta sobre estos términos podés hacerla a{" "}
            <a href="mailto:giigii.morazzo@gmail.com" className="text-purple-700 underline">giigii.morazzo@gmail.com</a>.
          </p>
        </Section>

        <Section title="Ley aplicable">
          <p>Estos términos se rigen por las leyes de la República Argentina.</p>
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
