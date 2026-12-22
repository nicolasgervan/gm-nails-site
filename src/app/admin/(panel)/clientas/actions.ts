"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { customerSchema, phoneKey } from "@/lib/customers";

function parseCustomerForm(formData: FormData) {
  return customerSchema.safeParse({
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
    email: formData.get("email") ?? "",
    instagram: formData.get("instagram") ?? "",
    birthday: formData.get("birthday") ?? "",
    notes: formData.get("notes") ?? "",
  });
}

export async function createCustomer(formData: FormData) {
  await requireAdmin();
  const parsed = parseCustomerForm(formData);
  if (!parsed.success) {
    redirect(`/admin/clientas/nueva?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Datos inválidos")}`);
  }
  const c = parsed.data;
  const key = phoneKey(c.phone);
  const dup = await sql`SELECT id FROM customers WHERE phone_key = ${key} LIMIT 1`;
  if (dup.length) {
    redirect(`/admin/clientas/nueva?error=${encodeURIComponent("Ya existe una clienta con ese teléfono. Buscala en la lista y editala desde ahí.")}`);
  }
  await sql`INSERT INTO customers (name, phone, phone_key, email, instagram, birthday, notes)
    VALUES (${c.name}, ${c.phone}, ${key}, ${c.email}, ${c.instagram}, ${c.birthday}, ${c.notes})`;
  revalidatePath("/admin/clientas");
  redirect("/admin/clientas?creada=1");
}

export async function updateCustomer(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!id) redirect("/admin/clientas");
  const parsed = parseCustomerForm(formData);
  if (!parsed.success) {
    redirect(`/admin/clientas/${id}?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Datos inválidos")}`);
  }
  const c = parsed.data;
  const key = phoneKey(c.phone);
  const dup = await sql`SELECT id FROM customers WHERE phone_key = ${key} AND id <> ${id} LIMIT 1`;
  if (dup.length) {
    redirect(`/admin/clientas/${id}?error=${encodeURIComponent("Ya existe otra clienta con ese teléfono.")}`);
  }
  await sql`UPDATE customers SET name=${c.name}, phone=${c.phone}, phone_key=${key}, email=${c.email},
    instagram=${c.instagram}, birthday=${c.birthday}, notes=${c.notes}, updated_at=now() WHERE id=${id}`;
  revalidatePath("/admin/clientas");
  redirect(`/admin/clientas/${id}?guardada=1`);
}

export async function deleteCustomer(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!id) redirect("/admin/clientas");
  await sql`DELETE FROM customers WHERE id = ${id}`;
  revalidatePath("/admin/clientas");
  redirect("/admin/clientas?eliminada=1");
}
