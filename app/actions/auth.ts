"use server";

import { findAccountByEmail } from "@/src/data/employees-data";
import { clearSession, createSession } from "@/src/lib/auth";
import {
  getAccountIdForSession,
  getHomePathForSession,
} from "@/src/lib/session";
import type { SignInState } from "@/src/types/definitions";
import { redirect } from "next/navigation";
import { z } from "zod";

const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Informe seu e-mail corporativo.")
    .pipe(z.email("Informe um e-mail corporativo válido.")),
  password: z.string().min(1, "Informe sua senha."),
});

export async function signInAction(
  _prevState: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const rawEmail = String(formData.get("email") ?? "").trim();
  const rawPassword = String(formData.get("password") ?? "");
  const remember = formData.get("remember") === "on";

  const parsed = signInSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      error: firstIssue?.message ?? "Verifique os dados informados.",
      email: rawEmail,
    };
  }

  const session = findAccountByEmail(parsed.data.email);

  if (!session) {
    return {
      error:
        "E-mail corporativo não encontrado. Use um e-mail cadastrado na Nexo.",
      email: parsed.data.email,
    };
  }

  await createSession(getAccountIdForSession(session), remember);
  redirect(getHomePathForSession(session));
}

export async function signOutAction(): Promise<void> {
  await clearSession();
  redirect("/");
}
