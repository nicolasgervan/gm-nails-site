import CustomerForm from "../CustomerForm";
import { createCustomer } from "../actions";

export const dynamic = "force-dynamic";

export default async function NuevaClientaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl text-purple-700 font-semibold">Nueva clienta</h1>
      {sp.error && <p className="rounded-xl bg-red-100 text-red-800 px-4 py-2 text-sm">{sp.error}</p>}
      <section className="bg-white rounded-xl border border-lilac-100 p-5">
        <CustomerForm action={createCustomer} submitLabel="Guardar clienta" />
      </section>
    </div>
  );
}
