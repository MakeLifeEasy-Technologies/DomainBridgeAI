import { NextResponse } from "next/server";
import {
  AuthChallengeError,
  issueAuthCode,
  requiresEmailVerification,
} from "@/app/lib/auth-challenges";
import { createAuthenticatedResponse } from "@/app/lib/auth-response";
import { createFreeUser, DuplicateUserError } from "@/app/lib/user-store";

export const runtime = "nodejs";

function response(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (process.env.PUBLIC_SIGNUP_ENABLED !== "true") {
    return response(
      { error: "Free account registration is currently disabled. Contact the workspace administrator." },
      403,
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return response({ error: "Enter a valid email and password." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (
    email.length > 254
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || password.length < 12
    || password.length > 128
  ) {
    return response(
      { error: "Enter a valid email and a password between 12 and 128 characters." },
      400,
    );
  }

  const reservedIdentifiers = [
    process.env.SUPERADMIN_USERNAME,
    process.env.SUPERADMIN_EMAIL,
    process.env.ADMIN_EMAIL,
    process.env.USER_EMAIL,
    process.env.PACKAGE1_USERNAME,
    process.env.PACKAGE1_EMAIL,
  ]
    .filter((identifier): identifier is string => Boolean(identifier))
    .map((identifier) => identifier.trim().toLowerCase());

  if (reservedIdentifiers.includes(email)) {
    return response({ error: "This email is reserved for a workspace account." }, 409);
  }

  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    return response(
      { error: "Authentication is not configured. Set AUTH_SECRET to a unique value of at least 32 characters." },
      503,
    );
  }

  try {
    if (!requiresEmailVerification()) {
      await createFreeUser(email, password);
      return createAuthenticatedResponse(email, "user", "free", secret);
    }

    const challenge = await issueAuthCode({
      email,
      sessionEmail: email,
      purpose: "signup",
      role: "user",
      packageName: "free",
      password,
    });
    return response({ ...challenge, expiresInSeconds: 10 * 60 }, 202);
  } catch (error) {
    if (error instanceof DuplicateUserError) {
      return response({ error: error.message }, 409);
    }

    if (error instanceof AuthChallengeError) {
      return response({ error: error.message }, error.status);
    }

    console.error("Unable to create a Free account.", error);
    return response(
      { error: "Free account registration is temporarily unavailable. Contact the workspace administrator." },
      503,
    );
  }
}
