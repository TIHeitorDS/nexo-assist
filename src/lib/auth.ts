import {
  REMEMBER_ME_MAX_AGE_SECONDS,
  SESSION_COOKIE_NAME,
  getSessionFromCookieValue,
} from "@/src/lib/session";
import type {
  AnalystProfile,
  AuthSession,
  Employee,
} from "@/src/types/definitions";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export const getCurrentSession = cache(
  async (): Promise<AuthSession | null> => {
    const cookieStore = await cookies();
    const sessionValue = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return getSessionFromCookieValue(sessionValue);
  },
);

export async function getCurrentEmployee(): Promise<Employee | null> {
  const session = await getCurrentSession();
  return session?.role === "employee" ? session.employee : null;
}

export async function getCurrentAnalyst(): Promise<AnalystProfile | null> {
  const session = await getCurrentSession();
  return session?.role === "analyst" ? session.analyst : null;
}

export async function requireCurrentEmployee(): Promise<Employee> {
  const session = await getCurrentSession();

  if (!session) {
    redirect("/");
  }

  if (session.role === "analyst") {
    redirect("/conversations");
  }

  return session.employee;
}

export async function requireCurrentAnalyst(): Promise<AnalystProfile> {
  const session = await getCurrentSession();

  if (!session) {
    redirect("/");
  }

  if (session.role === "employee") {
    redirect("/chat");
  }

  return session.analyst;
}

export async function createSession(
  accountId: string,
  remember: boolean,
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, accountId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(remember ? { maxAge: REMEMBER_ME_MAX_AGE_SECONDS } : {}),
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
