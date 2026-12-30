import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: bounce visitors without a session cookie to /login.
// Real session validation happens in requireUser()/requireShop() on the server.
const PUBLIC = ["/login", "/signup", "/forgot", "/i/", "/c/", "/api/shops/"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Platform admin area has its own login and cookie (checked again on the server).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname === "/admin/login" || pathname === "/admin/setup") return NextResponse.next();
    if (!request.cookies.has("os_admin")) return NextResponse.redirect(new URL("/admin/login", request.url));
    return NextResponse.next();
  }
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (!request.cookies.has("os_session")) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|icon|apple-icon|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
