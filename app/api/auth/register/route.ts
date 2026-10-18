import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE, SESSION_DURATION_SECONDS } from "@/app/lib/auth";
import { createFreeUser, DuplicateUserError } from "@/app/lib/user-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.PUBLIC_SIGNUP_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Free account registration is currently disabled. Contact the workspace administrator." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (
    email.length > 254
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || password.length < 12
    || password.length > 128
  ) {
    return NextResponse.json(
      { error: "Enter a valid email and a password between 12 and 128 characters." },
      { status: 400 },
    );
  }

  const reservedIdentifiers = [
    process.env.SUPERADMIN_USERNAME,
    process.env.ADMIN_EMAIL,
    process.env.USER_EMAIL,
    process.env.PACKAGE1_USERNAME,
  ]
    .filter((identifier): identifier is string => Boolean(identifier))
    .map((identifier) => identifier.trim().toLowerCase());

  if (reservedIdentifiers.includes(email)) {
    return NextResponse.json({ error: "This email is reserved for a workspace account." }, { status: 409 });
  }

  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    return NextResponse.json(
      { error: "Authentication is not configured. Set AUTH_SECRET to a unique value of at least 32 characters." },
      { status: 503 },
    );
  }

  try {
    await createFreeUser(email, password);
    const token = await createSessionToken(
      {
        email,
        role: "user",
        package: "free",
        expiresAt: Date.now() + SESSION_DURATION_SECONDS * 1000,
      },
      secret,
    );
    const response = NextResponse.json({ email, role: "user", package: "free" }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DURATION_SECONDS,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (error instanceof DuplicateUserError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    console.error("Unable to create a Free account.", error);
    return NextResponse.json(
      { error: "Free account registration is temporarily unavailable. Contact the workspace administrator." },
      { status: 503 },
    );
  }
}
