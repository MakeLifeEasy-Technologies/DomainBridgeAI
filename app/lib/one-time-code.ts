import { randomInt } from "node:crypto";

const CODE_LENGTH = 6;

export function generateVerificationCode(): string {
  return randomInt(0, 10 ** CODE_LENGTH).toString().padStart(CODE_LENGTH, "0");
}

async function importCodeHashKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function hashVerificationCode(
  challengeId: string,
  code: string,
  secret: string,
): Promise<string> {
  const key = await importCodeHashKey(secret);
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${challengeId}:${code}`)),
  );
  return Buffer.from(signature).toString("base64url");
}

export async function verifyVerificationCode(
  challengeId: string,
  code: string,
  storedHash: string,
  secret: string,
): Promise<boolean> {
  if (!/^\d{6}$/.test(code)) {
    return false;
  }

  const key = await importCodeHashKey(secret);
  return crypto.subtle.verify(
    "HMAC",
    key,
    Buffer.from(storedHash, "base64url"),
    new TextEncoder().encode(`${challengeId}:${code}`),
  );
}
