export default function CustomerForm({
  action,
  customer,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  customer?: {
    name: string; phone: string; email: string | null; instagram: string | null;
    birthday: string | Date | null; notes: string;
  };
  submitLabel: string;
}) {
  const birthday = customer?.birthday
    ? (customer.birthday instanceof Date ? customer.birthday.toISOString().slice(0, 10) : String(customer.birthday).slice(0, 10))
    : "";
  return (
    <form action={action} className="grid sm:grid-cols-2 gap-3 text-sm">
      {customer && <input type="hidden" name="id" value={String((customer as { id?: number }).id ?? "")} />}
      <div>
        <label htmlFor="cf-name" className="block text-xs text-ink/70 mb-1">Nombre</label>
        <input id="cf-name" name="name" required maxLength={100} defaultValue={customer?.name ?? ""}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div>
        <label htmlFor="cf-phone" className="block text-xs text-ink/70 mb-1">Teléfono (WhatsApp)</label>
        <input id="cf-phone" name="phone" required maxLength={25} defaultValue={customer?.phone ?? ""}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div>
        <label htmlFor="cf-email" className="block text-xs text-ink/70 mb-1">Email (opcional)</label>
        <input id="cf-email" name="email" type="email" maxLength={150} defaultValue={customer?.email ?? ""}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div>
        <label htmlFor="cf-instagram" className="block text-xs text-ink/70 mb-1">Instagram (opcional)</label>
        <input id="cf-instagram" name="instagram" maxLength={200} defaultValue={customer?.instagram ?? ""} placeholder="@usuario"
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div>
        <label htmlFor="cf-birthday" className="block text-xs text-ink/70 mb-1">Cumpleaños (opcional)</label>
        <input id="cf-birthday" name="birthday" type="date" defaultValue={birthday}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="cf-notes" className="block text-xs text-ink/70 mb-1">Notas internas (opcional)</label>
        <textarea id="cf-notes" name="notes" rows={3} maxLength={1000} defaultValue={customer?.notes ?? ""}
          className="w-full rounded-lg border border-lilac-300 px-2 py-1.5" />
      </div>
      <div className="sm:col-span-2">
        <button className="px-5 py-2 rounded-full bg-purple-700 text-white">{submitLabel}</button>
      </div>
    </form>
  );
}
