export const SESSION_COOKIE = "domainbridge_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 8;

export type UserRole = "super_admin" | "admin" | "user";

export type Session = {
  email: string;
  role: UserRole;
  package?: "free" | "package1";
  expiresAt: number;
};

function encodeBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));

  return new TextDecoder().decode(bytes);
}

async function sign(value: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

function encodeSignature(signature: Uint8Array): string {
  let binary = "";

  for (const byte of signature) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createSessionToken(session: Session, secret: string): Promise<string> {
  const payload = encodeBase64Url(JSON.stringify(session));
  return `${payload}.${encodeSignature(await sign(payload, secret))}`;
}

export async function verifySessionToken(
  token: string | undefined,
  secret: string | undefined,
): Promise<Session | null> {
  // Local page development only. This bypass is deliberately unavailable in
  // production even if the environment flag is accidentally enabled there.
  if (process.env.NODE_ENV === "development" && process.env.DEV_AUTH_BYPASS === "true") {
    return {
      email: "local-developer@localhost",
      role: "super_admin",
      package: "free",
      expiresAt: Date.now() + SESSION_DURATION_SECONDS * 1000,
    };
  }

  if (!token || !secret || secret.length < 32) {
    return null;
  }

  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) {
    return null;
  }

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signatureBytes = Uint8Array.from(
      atob(signature.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(signature.length / 4) * 4, "=")),
      (character) => character.charCodeAt(0),
    );

    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      new TextEncoder().encode(payload),
    );

    if (!isValid) {
      return null;
    }

    const session = JSON.parse(decodeBase64Url(payload)) as Partial<Session>;
    if (
      typeof session.email !== "string"
      || (session.role !== "super_admin" && session.role !== "admin" && session.role !== "user")
      || (session.package !== undefined && session.package !== "free" && session.package !== "package1")
      || typeof session.expiresAt !== "number"
      || session.expiresAt <= Date.now()
    ) {
      return null;
    }

    return session as Session;
  } catch {
    return null;
  }
}
