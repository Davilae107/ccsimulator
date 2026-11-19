import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: send visitors without a session cookie to the login page.
// The real session and permission checks run on the server in every page and action.

const PRIVATE_PREFIXES = [
  "/dashboard",
  "/play",
  "/call",
  "/history",
  "/leaderboard",
  "/profile",
  "/teacher",
  "/admin",
  "/change-password",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPrivate = PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isPrivate && !getSessionCookie(request)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|media|favicon.ico).*)"],
};
