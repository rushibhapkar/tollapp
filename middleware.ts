import { NextRequest, NextResponse } from "next/server";

// Routes that don't require authentication
const PUBLIC_PATHS = ["/login"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));
  const cookie = request.cookies.get("authUser");

  let authPayload: { username: string; role: "admin" | "user" } | null = null;
  if (cookie) {
    try {
      authPayload = JSON.parse(decodeURIComponent(cookie.value));
    } catch {
      authPayload = null;
    }
  }

  // Not logged in, trying to reach a protected page -> send to /login
  if (!authPayload && !isPublicPath) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  // Already logged in, trying to reach /login -> send to the app
  if (authPayload && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // /admin is restricted to the admin account only
  if (pathname.startsWith("/admin") && authPayload?.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)"],
};