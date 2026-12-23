import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Sends visitors without a session cookie to the sign-in page before anything renders.
 * It only looks at whether the cookie is there: every admin page and action checks the session itself.
 */
export function proxy(request: NextRequest) {
  // Saves go through, so the action can answer "you're signed out" without taking the page away.
  if (request.method !== "GET" && request.method !== "HEAD") return;
  if (getSessionCookie(request)) return;
  const login = new URL("/admin/login", request.url);
  if (request.nextUrl.pathname !== "/admin")
    login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/admin", "/admin/((?!login$).*)"] };
