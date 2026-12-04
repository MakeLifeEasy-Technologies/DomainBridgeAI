import { NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
  type UserRole,
} from "@/app/lib/auth";

export async function createAuthenticatedResponse(
  email: string,
  role: UserRole,
  packageName: "free" | "package1",
  secret: string,
): Promise<NextResponse> {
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
