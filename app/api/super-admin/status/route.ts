import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/app/lib/auth";

export async function GET() {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get(SESSION_COOKIE)?.value,
    process.env.AUTH_SECRET,
  );

  if (session?.role !== "super_admin") {
    return NextResponse.json({ error: "Super admin access required." }, { status: 403 });
  }

  return NextResponse.json({
    accounts: {
      superAdmin: Boolean(process.env.SUPERADMIN_USERNAME && process.env.SUPERADMIN_PASSWORD),
      admin: Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && process.env.ADMIN_ROLE === "admin"),
      user: Boolean(process.env.USER_EMAIL && process.env.USER_PASSWORD && process.env.USER_ROLE === "user"),
      package1: Boolean(process.env.PACKAGE1_USERNAME && process.env.PACKAGE1_PASSWORD),
    },
    domainModelEndpointConfigured: Boolean(process.env.DOMAIN_MODEL_API_URL),
    sponsoredPlacementConfigured: Boolean(
      process.env.SPONSORED_AD_TITLE && process.env.SPONSORED_AD_DESCRIPTION && process.env.SPONSORED_AD_URL,
    ),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    paymentProviderConfigured: Boolean(process.env.PAYMENT_PROVIDER),
  }, { headers: { "Cache-Control": "no-store" } });
}
