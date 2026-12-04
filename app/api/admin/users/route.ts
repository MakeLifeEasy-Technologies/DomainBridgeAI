import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/app/lib/auth";
import { listRegisteredUsers, type UserDirectoryEntry } from "@/app/lib/user-store";

export const runtime = "nodejs";

export async function GET() {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get(SESSION_COOKIE)?.value,
    process.env.AUTH_SECRET,
  );
  if (session?.role !== "admin" && session?.role !== "super_admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const users = await listRegisteredUsers();
    const environmentAccounts: UserDirectoryEntry[] = [
      ...(session.role === "super_admin"
        ? [{
          email: process.env.SUPERADMIN_USERNAME?.trim() || "",
          role: "super_admin" as const,
          package: "free" as const,
          source: "environment" as const,
          createdAt: null,
        }]
        : []),
      {
        email: process.env.ADMIN_EMAIL?.trim() || "",
        role: "admin" as const,
        package: "free" as const,
        source: "environment" as const,
        createdAt: null,
      },
      {
        email: process.env.USER_EMAIL?.trim() || "",
        role: "user" as const,
        package: "free" as const,
        source: "environment" as const,
        createdAt: null,
      },
      {
        email: process.env.PACKAGE1_USERNAME?.trim() || "",
        role: "user" as const,
        package: "package1" as const,
        source: "environment" as const,
        createdAt: null,
      },
    ].filter((account) => account.email);

    return NextResponse.json(
      {
        users: [...environmentAccounts, ...users].map(({ email, role, package: accountPackage, createdAt }) => ({
          email,
          role,
          package: accountPackage,
          createdAt,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to load the account directory.", error);
    return NextResponse.json(
      { error: "The account directory is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
