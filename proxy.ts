import {
  SESSION_COOKIE_NAME,
  getHomePathForSession,
  getSessionFromCookieValue,
} from "@/src/lib/session";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const EMPLOYEE_PREFIXES = ["/chat", "/profile"];
const ANALYST_PREFIXES = ["/conversations"];

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = getSessionFromCookieValue(sessionCookie);

  if (pathname === "/") {
    if (session) {
      return NextResponse.redirect(
        new URL(getHomePathForSession(session), request.url),
      );
    }

    if (sessionCookie) {
      const response = NextResponse.next();
      response.cookies.delete(SESSION_COOKIE_NAME);
      return response;
    }

    return NextResponse.next();
  }

  if (matchesPrefix(pathname, EMPLOYEE_PREFIXES)) {
    if (!session) {
      const response = NextResponse.redirect(new URL("/", request.url));
      if (sessionCookie) {
        response.cookies.delete(SESSION_COOKIE_NAME);
      }
      return response;
    }

    if (session.role !== "employee") {
      return NextResponse.redirect(new URL("/conversations", request.url));
    }

    return NextResponse.next();
  }

  if (matchesPrefix(pathname, ANALYST_PREFIXES)) {
    if (!session) {
      const response = NextResponse.redirect(new URL("/", request.url));
      if (sessionCookie) {
        response.cookies.delete(SESSION_COOKIE_NAME);
      }
      return response;
    }

    if (session.role !== "analyst") {
      return NextResponse.redirect(new URL("/chat", request.url));
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/chat/:path*", "/profile/:path*", "/conversations/:path*"],
};
