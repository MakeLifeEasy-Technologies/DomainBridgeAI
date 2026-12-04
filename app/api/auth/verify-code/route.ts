import { NextResponse } from "next/server";
import { AuthChallengeError, verifyAuthCode } from "@/app/lib/auth-challenges";
import { createAuthenticatedResponse } from "@/app/lib/auth-response";
import { DuplicateUserError } from "@/app/lib/user-store";

export const runtime = "nodejs";

function response(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: { challengeId?: unknown; code?: unknown };
  try {
    body = await request.json();
  } catch {
    return response({ error: "Enter the verification code from your email." }, 400);
  }

  const challengeId = typeof body.challengeId === "string" ? body.challengeId : "";
  const code = typeof body.code === "string" ? body.code : "";
  if (!/^[\da-f-]{36}$/i.test(challengeId) || !/^\d{6}$/.test(code)) {
    return response({ error: "Enter a valid six-digit verification code." }, 400);
  }

  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    return response(
      { error: "Authentication is not configured. Set AUTH_SECRET to a unique value of at least 32 characters." },
      503,
    );
  }

  try {
    const session = await verifyAuthCode(challengeId, code);
    return createAuthenticatedResponse(
      session.email,
      session.role,
      session.packageName,
      secret,
    );
  } catch (error) {
    if (error instanceof AuthChallengeError) {
      return response({ error: error.message }, error.status);
    }

    if (error instanceof DuplicateUserError) {
      return response({ error: error.message }, 409);
    }

    console.error("Unable to verify an authentication code.", error);
    return response({ error: "Unable to verify the code. Please try again later." }, 503);
  }
}
