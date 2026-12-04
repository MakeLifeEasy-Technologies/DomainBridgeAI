import { randomBytes, scrypt, timingSafeEqual, createCipheriv, createDecipheriv } from "node:crypto";
import { mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { UserRole } from "./auth";

type StoredUser = {
  id: string;
  email: string;
  role: "user";
  package: "free";
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
};

export type UserDirectoryEntry = {
  email: string;
  role: UserRole;
  package: "free" | "package1";
  source: "environment" | "filesystem";
  createdAt: string | null;
};

type EncryptedUserFile = {
  version: 1;
  iv: string;
  tag: string;
  ciphertext: string;
};

type D1StoredUser = {
  id: string;
  email: string;
  role: "user";
  package: "free";
  password_salt: string;
  password_hash: string;
  created_at: string;
};

const PASSWORD_HASH_BYTES = 64;
let writeQueue: Promise<void> = Promise.resolve();

async function getCloudflareDatabase() {
  if (process.env.CLOUDFLARE_WORKER !== "true") {
    return null;
  }

  const { env } = await getCloudflareContext({ async: true });
  return env.USER_DB;
}

function mapD1User(user: D1StoredUser): StoredUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    package: user.package,
    passwordSalt: user.password_salt,
    passwordHash: user.password_hash,
    createdAt: user.created_at,
  };
}

export class DuplicateUserError extends Error {
  constructor() {
    super("An account with this email already exists.");
    this.name = "DuplicateUserError";
  }
}

export type FreeUserPasswordHash = {
  passwordSalt: string;
  passwordHash: string;
};

function getEncryptionKey(): Buffer {
  const encodedKey = process.env.USER_STORE_ENCRYPTION_KEY;
  if (!encodedKey) {
    throw new Error("USER_STORE_ENCRYPTION_KEY is not configured.");
  }

  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32) {
    throw new Error("USER_STORE_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  }

  return key;
}

function getStorePath(): string {
  return path.resolve(
    /* turbopackIgnore: true */
    process.cwd(),
    process.env.USER_STORE_PATH?.trim() || "data/users.enc",
  );
}

function derivePasswordHash(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, PASSWORD_HASH_BYTES, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(derivedKey);
    });
  });
}

function encryptUsers(users: StoredUser[]): EncryptedUserFile {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(users), "utf8"),
    cipher.final(),
  ]);

  return {
    version: 1,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

function isEncryptedUserFile(value: unknown): value is EncryptedUserFile {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return record.version === 1
    && typeof record.iv === "string"
    && typeof record.tag === "string"
    && typeof record.ciphertext === "string";
}

function decryptUsers(fileContents: string): StoredUser[] {
  const parsedEnvelope: unknown = JSON.parse(fileContents);
  if (!isEncryptedUserFile(parsedEnvelope)) {
    throw new Error("The encrypted user store has an unsupported or invalid format.");
  }
  const envelope = parsedEnvelope;

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(envelope.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
  const users: unknown = JSON.parse(plaintext);

  if (!Array.isArray(users)) {
    throw new Error("The decrypted user store contains invalid account data.");
  }

  const records: unknown[] = users;
  const storedUsers = records.filter(isStoredUser);
  if (storedUsers.length !== records.length) {
    throw new Error("The decrypted user store contains invalid account data.");
  }

  return storedUsers;
}

function isStoredUser(user: unknown): user is StoredUser {
  if (typeof user !== "object" || user === null) {
    return false;
  }

  const record = user as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.email === "string"
    && record.role === "user"
    && record.package === "free"
    && typeof record.passwordSalt === "string"
    && typeof record.passwordHash === "string"
    && typeof record.createdAt === "string";
}

async function readUsers(): Promise<StoredUser[]> {
  getEncryptionKey();
  try {
    return decryptUsers(await readFile(getStorePath(), "utf8"));
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function writeUsers(users: StoredUser[]): Promise<void> {
  const storePath = getStorePath();
  const directory = path.dirname(storePath);
  await mkdir(directory, { recursive: true, mode: 0o700 });

  const temporaryPath = `${storePath}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  const envelope = encryptUsers(users);
  try {
    await writeFile(temporaryPath, JSON.stringify(envelope), { encoding: "utf8", mode: 0o600, flag: "wx" });
    await rename(temporaryPath, storePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

async function acquireFileLock(lockPath: string): Promise<() => Promise<void>> {
  const deadline = Date.now() + 10_000;

  while (Date.now() < deadline) {
    try {
      const lock = await open(lockPath, "wx", 0o600);
      try {
        await lock.writeFile(JSON.stringify({ pid: process.pid, createdAt: Date.now() }));
      } catch (error) {
        await lock.close();
        await rm(lockPath, { force: true });
        throw error;
      }
      return async () => {
        await lock.close();
        await rm(lockPath, { force: true });
      };
    } catch (error) {
      if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "EEXIST") {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }

  throw new Error("Timed out waiting for the user-store file lock.");
}

async function withWriteLock<T>(operation: () => Promise<T>): Promise<T> {
  let releaseQueue: () => void = () => undefined;
  const previous = writeQueue;
  writeQueue = new Promise<void>((resolve) => {
    releaseQueue = resolve;
  });
  await previous;

  try {
    const storePath = getStorePath();
    const directory = path.dirname(storePath);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const releaseFileLock = await acquireFileLock(`${storePath}.lock`);
    try {
      return await operation();
    } finally {
      await releaseFileLock();
    }
  } finally {
    releaseQueue();
  }
}

export async function hashFreeUserPassword(password: string): Promise<FreeUserPasswordHash> {
  const passwordSalt = randomBytes(16).toString("base64url");
  const passwordHash = (await derivePasswordHash(password, passwordSalt)).toString("base64url");
  return { passwordSalt, passwordHash };
}

export async function createFreeUserWithPasswordHash(
  email: string,
  passwordHash: FreeUserPasswordHash,
): Promise<void> {
  const database = await getCloudflareDatabase();
  if (database) {
    const result = await database.prepare(
      `INSERT INTO users (id, email, role, package, password_salt, password_hash, created_at)
       VALUES (?, ?, 'user', 'free', ?, ?, ?)
       ON CONFLICT(email) DO NOTHING`,
    ).bind(
      randomBytes(16).toString("hex"),
      email,
      passwordHash.passwordSalt,
      passwordHash.passwordHash,
      new Date().toISOString(),
    ).run();

    if (result.meta.changes === 0) {
      throw new DuplicateUserError();
    }
    return;
  }

  return withWriteLock(async () => {
    const users = await readUsers();
    if (users.some((user) => user.email === email)) {
      throw new DuplicateUserError();
    }

    const user: StoredUser = {
      id: randomBytes(16).toString("hex"),
      email,
      role: "user",
      package: "free",
      passwordSalt: passwordHash.passwordSalt,
      passwordHash: passwordHash.passwordHash,
      createdAt: new Date().toISOString(),
    };
    await writeUsers([...users, user]);
  });
}

export async function createFreeUser(email: string, password: string): Promise<void> {
  return createFreeUserWithPasswordHash(email, await hashFreeUserPassword(password));
}

export async function freeUserExists(email: string): Promise<boolean> {
  const database = await getCloudflareDatabase();
  if (database) {
    const user = await database.prepare(
      "SELECT 1 AS present FROM users WHERE email = ? LIMIT 1",
    ).bind(email).first<{ present: number }>();
    return user !== null;
  }

  return (await readUsers()).some((user) => user.email === email);
}

export async function authenticateFreeUser(email: string, password: string): Promise<StoredUser | null> {
  const database = await getCloudflareDatabase();
  const storedUser = database
    ? await database.prepare(
      `SELECT id, email, role, package, password_salt, password_hash, created_at
       FROM users WHERE email = ? LIMIT 1`,
    ).bind(email).first<D1StoredUser>()
    : null;
  const user = database
    ? storedUser ? mapD1User(storedUser) : null
    : (await readUsers()).find((candidate) => candidate.email === email) ?? null;
  if (!user) {
    return null;
  }

  const actualHash = await derivePasswordHash(password, user.passwordSalt);
  const expectedHash = Buffer.from(user.passwordHash, "base64url");
  return actualHash.length === expectedHash.length && timingSafeEqual(actualHash, expectedHash)
    ? user
    : null;
}

export async function listRegisteredUsers(): Promise<UserDirectoryEntry[]> {
  const database = await getCloudflareDatabase();
  const users = database
    ? (await database.prepare(
      "SELECT email, role, package, created_at FROM users ORDER BY created_at DESC",
    ).all<Pick<D1StoredUser, "email" | "role" | "package" | "created_at">>()).results.map((user) => ({
      email: user.email,
      role: user.role,
      package: user.package,
      createdAt: user.created_at,
    }))
    : (await readUsers()).map(({ email, role, package: userPackage, createdAt }) => ({
      email,
      role,
      package: userPackage,
      createdAt,
    }));

  return users
    .map(({ email, role, package: userPackage, createdAt }) => ({
      email,
      role,
      package: userPackage,
      source: "filesystem" as const,
      createdAt,
    }))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}
