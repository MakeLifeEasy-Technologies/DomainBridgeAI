import { NextResponse } from "next/server";
import { AuthChallengeError, resendAuthCode } from "@/app/lib/auth-challenges";

export const runtime = "nodejs";

function response(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: { challengeId?: unknown };
  try {
    body = await request.json();
  } catch {
    return response({ error: "Request a new verification code and try again." }, 400);
  }

  const challengeId = typeof body.challengeId === "string" ? body.challengeId : "";
  if (!/^[\da-f-]{36}$/i.test(challengeId)) {
    return response({ error: "Request a new verification code and try again." }, 400);
  }

  try {
    const challenge = await resendAuthCode(challengeId);
    return response({ ...challenge, expiresInSeconds: 10 * 60 }, 200);
  } catch (error) {
    if (error instanceof AuthChallengeError) {
      return response({ error: error.message }, error.status);
    }

    console.error("Unable to resend an authentication code.", error);
    return response({ error: "Unable to send a new code. Please try again later." }, 503);
  }
}
