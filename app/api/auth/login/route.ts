import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { UserRole } from "@/app/lib/auth";
import { createAuthenticatedResponse } from "@/app/lib/auth-response";
import {
  AuthChallengeError,
  issueAuthCode,
  requiresEmailVerification,
} from "@/app/lib/auth-challenges";
import { authenticateFreeUser } from "@/app/lib/user-store";

export const runtime = "nodejs";

function passwordsMatch(provided: string, configured: string): boolean {
  const providedHash = createHash("sha256").update(provided).digest();
  const configuredHash = createHash("sha256").update(configured).digest();
  return timingSafeEqual(providedHash, configuredHash);
}

function response(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function isEmailAddress(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function POST(request: Request) {
  let body: { email?: unknown; username?: unknown; password?: unknown; package?: unknown };

  try {
    body = await request.json();
  } catch {
    return response({ error: "Enter a valid email and password." }, 400);
  }

  const submittedIdentifier = typeof body.username === "string"
    ? body.username.trim().toLowerCase()
    : typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!submittedIdentifier || typeof body.password !== "string") {
    return response({ error: "Enter a valid email and password." }, 400);
  }

  const submittedPassword = body.password;
  const requestedPackage = body.package === "package1" ? "package1" : "free";
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    return response(
      { error: "Authentication is not configured. Set AUTH_SECRET to a unique value of at least 32 characters." },
      503,
    );
  }

  if (requestedPackage === "package1") {
    const username = process.env.PACKAGE1_USERNAME;
    const password = process.env.PACKAGE1_PASSWORD;
    const verificationEmail = process.env.PACKAGE1_EMAIL;

    if (!username || !password) {
      return response(
        { error: "Package 1 sign-in is not configured. Set PACKAGE1_USERNAME and PACKAGE1_PASSWORD." },
        503,
      );
    }

    if (
      username.trim().toLowerCase() !== submittedIdentifier
      || !passwordsMatch(submittedPassword, password)
    ) {
      return response({ error: "Username or password is incorrect." }, 401);
    }

    if (!requiresEmailVerification()) {
      return createAuthenticatedResponse(username.trim(), "user", "package1", secret);
    }

    const destinationEmail = (verificationEmail || username).trim().toLowerCase();
    if (!isEmailAddress(destinationEmail)) {
      return response(
        { error: "Package 1 sign-in needs a valid PACKAGE1_EMAIL for verification codes." },
        503,
      );
    }

    try {
      const challenge = await issueAuthCode({
        email: destinationEmail,
        sessionEmail: username.trim(),
        purpose: "login",
        role: "user",
        packageName: "package1",
      });
      return response({ ...challenge, expiresInSeconds: 10 * 60 }, 202);
    } catch (error) {
      if (error instanceof AuthChallengeError) {
        return response({ error: error.message }, error.status);
      }

      console.error("Unable to start Package 1 sign-in verification.", error);
      return response({ error: "Unable to start sign-in verification. Please try again later." }, 503);
    }
  }

  const accounts: Array<{ username: string | undefined; verificationEmail: string | undefined; password: string | undefined; role: UserRole; configuredRole: string | undefined }> = [
    { username: process.env.SUPERADMIN_USERNAME, verificationEmail: process.env.SUPERADMIN_EMAIL, password: process.env.SUPERADMIN_PASSWORD, role: "super_admin", configuredRole: process.env.SUPERADMIN_ROLE },
    { username: process.env.ADMIN_EMAIL, verificationEmail: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, role: "admin", configuredRole: process.env.ADMIN_ROLE },
    { username: process.env.USER_EMAIL, verificationEmail: process.env.USER_EMAIL, password: process.env.USER_PASSWORD, role: "user", configuredRole: process.env.USER_ROLE },
  ];

  const account = accounts.find((candidate) =>
    candidate.username?.trim().toLowerCase() === submittedIdentifier,
  );

  if (!account?.username) {
    try {
      const registeredUser = await authenticateFreeUser(submittedIdentifier, submittedPassword);
      if (!registeredUser) {
        return response({ error: "Username or password is incorrect." }, 401);
      }

      if (!requiresEmailVerification()) {
        return createAuthenticatedResponse(registeredUser.email, "user", "free", secret);
      }

      const challenge = await issueAuthCode({
        email: registeredUser.email,
        sessionEmail: registeredUser.email,
        purpose: "login",
        role: "user",
        packageName: "free",
      });
      return response({ ...challenge, expiresInSeconds: 10 * 60 }, 202);
    } catch (error) {
      if (error instanceof AuthChallengeError) {
        return response({ error: error.message }, error.status);
      }

      console.error("Unable to authenticate a Free account.", error);
      return response(
        { error: "Free account sign-in is temporarily unavailable. Contact the workspace administrator." },
        503,
      );
    }
  }

  if (!account.password || account.configuredRole !== account.role) {
    return response(
      { error: "This account is not configured. Check its credentials and role in the private environment file." },
      503,
    );
  }

  if (!passwordsMatch(submittedPassword, account.password)) {
    return response({ error: "Username or password is incorrect." }, 401);
  }

  if (!requiresEmailVerification()) {
    return createAuthenticatedResponse(account.username.trim(), account.role, "free", secret);
  }

  const destinationEmail = (account.verificationEmail || account.username).trim().toLowerCase();
  if (!isEmailAddress(destinationEmail)) {
    return response(
      { error: "This workspace account needs a valid email address for verification codes." },
      503,
    );
  }

  try {
    const challenge = await issueAuthCode({
      email: destinationEmail,
      sessionEmail: account.username.trim(),
      purpose: "login",
      role: account.role,
      packageName: "free",
    });
    return response({ ...challenge, expiresInSeconds: 10 * 60 }, 202);
  } catch (error) {
    if (error instanceof AuthChallengeError) {
      return response({ error: error.message }, error.status);
    }

    console.error("Unable to start workspace sign-in verification.", error);
    return response({ error: "Unable to start sign-in verification. Please try again later." }, 503);
  }
}
