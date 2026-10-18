import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE, SESSION_DURATION_SECONDS, type UserRole } from "@/app/lib/auth";
import { authenticateFreeUser } from "@/app/lib/user-store";

export const runtime = "nodejs";

function passwordsMatch(provided: string, configured: string): boolean {
  const providedHash = createHash("sha256").update(provided).digest();
  const configuredHash = createHash("sha256").update(configured).digest();
  return timingSafeEqual(providedHash, configuredHash);
}

async function createLoginResponse(
  email: string,
  role: UserRole,
  packageName: "free" | "package1",
  secret: string,
) {
  const token = await createSessionToken(
    {
      email,
      role,
      package: packageName,
      expiresAt: Date.now() + SESSION_DURATION_SECONDS * 1000,
    },
    secret,
  );
  const response = NextResponse.json({ email, role, package: packageName });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: Request) {
  let body: { email?: unknown; username?: unknown; password?: unknown; package?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const submittedIdentifier = typeof body.username === "string"
    ? body.username.trim().toLowerCase()
    : typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!submittedIdentifier || typeof body.password !== "string") {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const submittedPassword = body.password;
  const secret = process.env.AUTH_SECRET;
  const requestedPackage = body.package === "package1" ? "package1" : "free";

  if (requestedPackage === "package1") {
    const username = process.env.PACKAGE1_USERNAME;
    const password = process.env.PACKAGE1_PASSWORD;

    if (!secret || secret.length < 32 || !username || !password) {
      return NextResponse.json(
        { error: "Package 1 sign-in is not configured. Set PACKAGE1_USERNAME, PACKAGE1_PASSWORD, and AUTH_SECRET." },
        { status: 503 },
      );
    }

    if (
      username.trim().toLowerCase() !== submittedIdentifier
      || !passwordsMatch(submittedPassword, password)
    ) {
      return NextResponse.json({ error: "Username or password is incorrect." }, { status: 401 });
    }

    return createLoginResponse(username.trim(), "user", "package1", secret);
  }

  const accounts: Array<{ username: string | undefined; password: string | undefined; role: UserRole; configuredRole: string | undefined }> = [
    { username: process.env.SUPERADMIN_USERNAME, password: process.env.SUPERADMIN_PASSWORD, role: "super_admin", configuredRole: process.env.SUPERADMIN_ROLE },
    { username: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, role: "admin", configuredRole: process.env.ADMIN_ROLE },
    { username: process.env.USER_EMAIL, password: process.env.USER_PASSWORD, role: "user", configuredRole: process.env.USER_ROLE },
  ];

  if (!secret || secret.length < 32) {
    return NextResponse.json(
      { error: "Authentication is not configured. Set AUTH_SECRET to a unique value of at least 32 characters." },
      { status: 503 },
    );
  }

  const account = accounts.find((candidate) =>
    candidate.username?.trim().toLowerCase() === submittedIdentifier,
  );

  if (!account?.username) {
    try {
      const registeredUser = await authenticateFreeUser(submittedIdentifier, submittedPassword);
      if (!registeredUser) {
        return NextResponse.json({ error: "Username or password is incorrect." }, { status: 401 });
      }

      return createLoginResponse(registeredUser.email, "user", "free", secret);
    } catch (error) {
      console.error("Unable to authenticate a Free account.", error);
      return NextResponse.json(
        { error: "Free account sign-in is temporarily unavailable. Contact the workspace administrator." },
        { status: 503 },
      );
    }
  }

  if (!account.password || account.configuredRole !== account.role) {
    return NextResponse.json(
      { error: "This account is not configured. Check its credentials and role in the private environment file." },
      { status: 503 },
    );
  }

  if (!passwordsMatch(submittedPassword, account.password)) {
    return NextResponse.json({ error: "Username or password is incorrect." }, { status: 401 });
  }

  return createLoginResponse(account.username.trim(), account.role, "free", secret);
}
