import { findAccountById } from "@/src/data/employees-data";
import type { AuthSession } from "@/src/types/definitions";

export const SESSION_COOKIE_NAME = "nexo_session";
export const REMEMBER_ME_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function getHomePathForSession(
  session: AuthSession,
): "/chat" | "/conversations" {
  return session.role === "analyst" ? "/conversations" : "/chat";
}

export function getAccountIdForSession(session: AuthSession): string {
  return session.role === "analyst" ? session.analyst.id : session.employee.id;
}

export function getSessionFromCookieValue(
  value: string | undefined,
): AuthSession | null {
  if (!value) return null;
  return findAccountById(value) ?? null;
}
