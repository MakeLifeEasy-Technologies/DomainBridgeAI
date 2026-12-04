import { randomUUID } from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  createFreeUserWithPasswordHash,
  DuplicateUserError,
  freeUserExists,
  hashFreeUserPassword,
  type FreeUserPasswordHash,
} from "@/app/lib/user-store";
import type { UserRole } from "@/app/lib/auth";
import {
  generateVerificationCode,
  hashVerificationCode,
  verifyVerificationCode,
} from "@/app/lib/one-time-code";

const CODE_TTL_MS = 10 * 60 * 1000;
const SEND_COOLDOWN_MS = 60 * 1000;
const SEND_WINDOW_MS = 60 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 5;
const MAX_CODE_ATTEMPTS = 5;
const EMAIL_FROM = "DomainBridge AI <info@makelifeeasy.co.in>";

type AuthPurpose = "signup" | "login";
type UserPackage = "free" | "package1";

type AuthChallenge = {
  challenge_id: string;
  email: string;
  session_email: string;
  purpose: AuthPurpose;
  role: UserRole;
  package: UserPackage;
  code_hash: string;
  password_salt: string | null;
  password_hash: string | null;
  attempts: number;
  created_at: number;
  expires_at: number;
  consumed_at: number | null;
};

type AuthCodeRequest =
  | {
    email: string;
    sessionEmail: string;
    purpose: "signup";
    role: "user";
    packageName: "free";
    password: string;
  }
  | {
    email: string;
    sessionEmail: string;
    purpose: "login";
    role: UserRole;
    packageName: UserPackage;
  };

export class AuthChallengeError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 429 | 503,
  ) {
    super(message);
    this.name = "AuthChallengeError";
  }
}

export function requiresEmailVerification(): boolean {
  return !(process.env.NODE_ENV === "development" && process.env.CLOUDFLARE_WORKER !== "true");
}

function getAuthSecret(): string {
  const authSecret = process.env.AUTH_SECRET;
  if (!authSecret || authSecret.length < 32) {
    throw new AuthChallengeError(
      "Authentication is not configured. Set AUTH_SECRET to a unique value of at least 32 characters.",
      503,
    );
  }

  return authSecret;
}

function getResendApiKey(): string {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    throw new AuthChallengeError(
      "Email verification is not configured. Set RESEND_API_KEY and verify the sender domain with Resend.",
      503,
    );
  }

  return resendApiKey;
}

async function getAuthDatabase() {
  if (process.env.CLOUDFLARE_WORKER !== "true") {
    throw new AuthChallengeError(
      "Email verification requires the Cloudflare D1 runtime. Use the Cloudflare preview for local testing.",
      503,
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  return env.USER_DB;
}

async function reserveEmailSend(
  database: Awaited<ReturnType<typeof getAuthDatabase>>,
  email: string,
  purpose: AuthPurpose,
  now: number,
): Promise<void> {
  const limit = await database.prepare(
    `INSERT INTO auth_email_limits (email, purpose, window_started_at, last_sent_at, send_count)
     VALUES (?, ?, ?, ?, 1)
     ON CONFLICT(email, purpose) DO UPDATE SET
       window_started_at = CASE
         WHEN auth_email_limits.window_started_at <= ? THEN excluded.window_started_at
         ELSE auth_email_limits.window_started_at
       END,
       send_count = CASE
         WHEN auth_email_limits.window_started_at <= ? THEN 1
         ELSE auth_email_limits.send_count + 1
       END,
       last_sent_at = excluded.last_sent_at
     WHERE auth_email_limits.last_sent_at <= ?
       AND (auth_email_limits.window_started_at <= ? OR auth_email_limits.send_count < ?)
     RETURNING send_count`,
  ).bind(
    email,
    purpose,
    now,
    now,
    now - SEND_WINDOW_MS,
    now - SEND_WINDOW_MS,
    now - SEND_COOLDOWN_MS,
    now - SEND_WINDOW_MS,
    MAX_SENDS_PER_WINDOW,
  ).first<{ send_count: number }>();

  if (!limit) {
    throw new AuthChallengeError(
      "Please wait before requesting another verification code.",
      429,
    );
  }
}

async function cleanOldChallenges(
  database: Awaited<ReturnType<typeof getAuthDatabase>>,
  now: number,
): Promise<void> {
  await database.batch([
    database.prepare("DELETE FROM auth_challenges WHERE created_at < ?").bind(now - 24 * SEND_WINDOW_MS),
    database.prepare("DELETE FROM auth_email_limits WHERE window_started_at < ?").bind(now - 2 * SEND_WINDOW_MS),
  ]);
}

async function sendVerificationEmail(
  email: string,
  code: string,
  purpose: AuthPurpose,
  apiKey: string,
): Promise<void> {
  const action = purpose === "signup" ? "create your account" : "sign in";
  const body = {
    from: EMAIL_FROM,
    to: email,
    subject: "Your DomainBridge AI verification code",
    text: `Use ${code} to ${action}. This code expires in 10 minutes. If you did not request it, you can ignore this email.`,
    html: `<p>Use this code to ${action}:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>`,
  };

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("Verification email provider request failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    throw new AuthChallengeError(
      "Unable to send a verification code right now. Please try again later.",
      503,
    );
  }

  if (!response.ok) {
    console.error("Verification email provider rejected a message.", { status: response.status });
    throw new AuthChallengeError(
      "Unable to send a verification code right now. Please try again later.",
      503,
    );
  }
}

function isActiveChallenge(challenge: AuthChallenge | null, now: number): challenge is AuthChallenge {
  return Boolean(
    challenge
    && challenge.consumed_at === null
    && challenge.expires_at > now
    && challenge.attempts < MAX_CODE_ATTEMPTS,
  );
}

async function invalidateChallenge(
  database: Awaited<ReturnType<typeof getAuthDatabase>>,
  challengeId: string,
  codeHash: string,
  now: number,
): Promise<void> {
  await database.prepare(
    `UPDATE auth_challenges
     SET consumed_at = ?
     WHERE challenge_id = ? AND code_hash = ? AND consumed_at IS NULL`,
  ).bind(now, challengeId, codeHash).run();
}

export async function issueAuthCode(input: AuthCodeRequest): Promise<{ challengeId: string }> {
  const authSecret = getAuthSecret();
  const resendApiKey = getResendApiKey();
  const database = await getAuthDatabase();

  if (input.purpose === "signup" && await freeUserExists(input.email)) {
    throw new DuplicateUserError();
  }

  const now = Date.now();
  await cleanOldChallenges(database, now);
  await reserveEmailSend(database, input.email, input.purpose, now);
  await database.prepare(
    `UPDATE auth_challenges
     SET consumed_at = ?
     WHERE email = ? AND purpose = ? AND consumed_at IS NULL`,
  ).bind(now, input.email, input.purpose).run();

  const challengeId = randomUUID();
  const code = generateVerificationCode();
  const codeHash = await hashVerificationCode(challengeId, code, authSecret);
  const passwordHash: FreeUserPasswordHash | null = input.purpose === "signup"
    ? await hashFreeUserPassword(input.password)
    : null;

  await database.prepare(
    `INSERT INTO auth_challenges (
       challenge_id, email, session_email, purpose, role, package, code_hash,
       password_salt, password_hash, attempts, created_at, expires_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  ).bind(
    challengeId,
    input.email,
    input.sessionEmail,
    input.purpose,
    input.role,
    input.packageName,
    codeHash,
    passwordHash?.passwordSalt ?? null,
    passwordHash?.passwordHash ?? null,
    now,
    now + CODE_TTL_MS,
  ).run();

  try {
    await sendVerificationEmail(input.email, code, input.purpose, resendApiKey);
  } catch (error) {
    await invalidateChallenge(database, challengeId, codeHash, Date.now());
    throw error;
  }

  return { challengeId };
}

export async function resendAuthCode(challengeId: string): Promise<{ challengeId: string }> {
  const authSecret = getAuthSecret();
  const resendApiKey = getResendApiKey();
  const database = await getAuthDatabase();
  const now = Date.now();
  const challenge = await database.prepare(
    `SELECT challenge_id, email, session_email, purpose, role, package, code_hash,
            password_salt, password_hash, attempts, created_at, expires_at, consumed_at
     FROM auth_challenges WHERE challenge_id = ? LIMIT 1`,
  ).bind(challengeId).first<AuthChallenge>();

  if (!isActiveChallenge(challenge, now)) {
    throw new AuthChallengeError("This verification code has expired. Start again to request a new code.", 400);
  }

  await reserveEmailSend(database, challenge.email, challenge.purpose, now);
  const code = generateVerificationCode();
  const codeHash = await hashVerificationCode(challengeId, code, authSecret);
  const updated = await database.prepare(
    `UPDATE auth_challenges
     SET code_hash = ?, attempts = 0, created_at = ?, expires_at = ?
     WHERE challenge_id = ? AND code_hash = ? AND consumed_at IS NULL AND expires_at > ?`,
  ).bind(
    codeHash,
    now,
    now + CODE_TTL_MS,
    challengeId,
    challenge.code_hash,
    now,
  ).run();

  if (updated.meta.changes !== 1) {
    throw new AuthChallengeError("This verification code has expired. Start again to request a new code.", 400);
  }

  try {
    await sendVerificationEmail(challenge.email, code, challenge.purpose, resendApiKey);
  } catch (error) {
    await invalidateChallenge(database, challengeId, codeHash, Date.now());
    throw error;
  }

  return { challengeId };
}

export async function verifyAuthCode(
  challengeId: string,
  code: string,
): Promise<{ email: string; role: UserRole; packageName: UserPackage }> {
  const authSecret = getAuthSecret();
  const database = await getAuthDatabase();
  const now = Date.now();
  const challenge = await database.prepare(
    `SELECT challenge_id, email, session_email, purpose, role, package, code_hash,
            password_salt, password_hash, attempts, created_at, expires_at, consumed_at
     FROM auth_challenges WHERE challenge_id = ? LIMIT 1`,
  ).bind(challengeId).first<AuthChallenge>();

  if (!isActiveChallenge(challenge, now)) {
    throw new AuthChallengeError("Invalid or expired verification code. Start again to request a new code.", 400);
  }

  const attempt = await database.prepare(
    `UPDATE auth_challenges
     SET attempts = attempts + 1
     WHERE challenge_id = ? AND code_hash = ? AND consumed_at IS NULL
       AND expires_at > ? AND attempts < ?`,
  ).bind(challengeId, challenge.code_hash, now, MAX_CODE_ATTEMPTS).run();

  if (attempt.meta.changes !== 1) {
    throw new AuthChallengeError("Invalid or expired verification code. Start again to request a new code.", 400);
  }

  const isValid = await verifyVerificationCode(
    challengeId,
    code,
    challenge.code_hash,
    authSecret,
  );

  if (!isValid) {
    throw new AuthChallengeError("Invalid or expired verification code. Start again to request a new code.", 400);
  }

  const consumed = await database.prepare(
    `UPDATE auth_challenges
     SET consumed_at = ?
     WHERE challenge_id = ? AND code_hash = ? AND consumed_at IS NULL
       AND expires_at > ? AND attempts <= ?`,
  ).bind(
    Date.now(),
    challengeId,
    challenge.code_hash,
    Date.now(),
    MAX_CODE_ATTEMPTS,
  ).run();

  if (consumed.meta.changes !== 1) {
    throw new AuthChallengeError("Invalid or expired verification code. Start again to request a new code.", 400);
  }

  if (challenge.purpose === "signup") {
    if (!challenge.password_salt || !challenge.password_hash) {
      throw new Error("Signup challenge is missing its password hash.");
    }

    await createFreeUserWithPasswordHash(challenge.email, {
      passwordSalt: challenge.password_salt,
      passwordHash: challenge.password_hash,
    });
  }

  return {
    email: challenge.session_email,
    role: challenge.role,
    packageName: challenge.package,
  };
}
