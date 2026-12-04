import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/app/lib/auth";

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (
    pathname === "/api/auth/login"
    || pathname === "/api/auth/logout"
    || pathname === "/api/auth/session"
    || pathname === "/api/auth/verify-code"
    || pathname === "/api/auth/resend-code"
  ) {
    return NextResponse.next();
  }

  if (pathname === "/api/auth/register") {
    return process.env.PUBLIC_SIGNUP_ENABLED === "true"
      ? NextResponse.next()
      : NextResponse.json(
        { error: "Free account registration is currently disabled. Contact the workspace administrator." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
  }

  if (pathname === "/packages") {
    return NextResponse.next();
  }

  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
    process.env.AUTH_SECRET,
  );

  if (pathname === "/login") {
    const isPackage1Application = request.nextUrl.searchParams.get("package") === "package1";
    return session && !isPackage1Application
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
  }

  if (pathname === "/register") {
    if (process.env.PUBLIC_SIGNUP_ENABLED !== "true") {
      return NextResponse.redirect(new URL("/login?signup=disabled", request.url));
    }

    return session
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
  }

  if (
    (pathname === "/super-admin" || pathname.startsWith("/super-admin/"))
    && session
    && session.role !== "super_admin"
  ) {
    return new NextResponse("Super admin access required.", { status: 403 });
  }

  if (
    (pathname === "/admin/users" || pathname.startsWith("/admin/users/"))
    && session
    && session.role !== "admin"
    && session.role !== "super_admin"
  ) {
    return new NextResponse("Admin access required.", { status: 403 });
  }

  if (pathname.startsWith("/api/super-admin/") && session && session.role !== "super_admin") {
    return NextResponse.json({ error: "Super admin access required." }, { status: 403 });
  }

  if (session) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
