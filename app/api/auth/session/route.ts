import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/app/lib/auth";

function getSponsoredPlacement() {
  const title = process.env.SPONSORED_AD_TITLE?.trim();
  const description = process.env.SPONSORED_AD_DESCRIPTION?.trim();
  const destination = process.env.SPONSORED_AD_URL?.trim();

  if (!title || !description || !destination) {
    return null;
  }

  try {
    const url = new URL(destination);
    if (url.protocol !== "https:") {
      return null;
    }

    return {
      label: process.env.SPONSORED_AD_LABEL?.trim() || "Sponsored",
      title,
      description,
      url: url.toString(),
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get(SESSION_COOKIE)?.value,
    process.env.AUTH_SECRET,
  );

  if (!session) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  return NextResponse.json(
    {
      email: session.email,
      role: session.role,
      package: session.package ?? "free",
      sponsoredPlacement: getSponsoredPlacement(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
