import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic redirect for signed-out visitors (cookie presence only, no DB call).
 * NOT a security boundary: every page and server action re-checks the session
 * through the Data Access Layer (`requireUser()` in src/server/auth/session.ts).
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);
  const { pathname, search } = request.nextUrl;
  loginUrl.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/timetable/:path*",
    "/tasks/:path*",
    "/calendar/:path*",
    "/profile/:path*",
    "/notifications/:path*",
    "/welcome/:path*",
  ],
};
