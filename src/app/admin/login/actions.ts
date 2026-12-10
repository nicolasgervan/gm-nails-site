"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { createSessionToken, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/ratelimit";

export async function loginAction(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) redirect("/admin/login?error=1");

  const email = parsed.data.email.toLowerCase();
  if (!rateLimit(`login:${email}`, 5, 10 * 60 * 1000)) {
    redirect("/admin/login?error=2");
  }

  const adminEmail = (process.env.ADMIN_EMAIL ?? "").toLowerCase();
  const hash = process.env.ADMIN_PASSWORD_HASH ?? "";
  const passOk = hash ? await bcrypt.compare(parsed.data.password, hash) : false;

  if (email !== adminEmail || !passOk) {
    redirect("/admin/login?error=1");
  }

  const token = await createSessionToken(adminEmail);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions);
  redirect("/admin/turnos");
}

export async function logoutAction() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/admin/login");
}
