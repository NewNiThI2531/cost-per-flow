import crypto from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { getDb, isDatabaseConfigured, schema } from "@/db";

export const SESSION_COOKIE_NAME = "salaryflow_session";
const SESSION_TTL_DAYS = 30;

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  name: string;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set to a strong random string (>= 16 chars) in production.");
  }
  return "dev-only-salaryflow-secret-change-in-production";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHmac("sha256", getAuthSecret()).update(rawToken).digest("hex");
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(schema.authSessions).values({
    id: crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt,
  });

  return { token: rawToken, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  const existing = jar.get(SESSION_COOKIE_NAME)?.value;
  if (existing && isDatabaseConfigured()) {
    try {
      const db = getDb();
      const tokenHash = hashSessionToken(existing);
      await db.delete(schema.authSessions).where(eq(schema.authSessions.tokenHash, tokenHash));
    } catch {
      // Ignore cleanup errors on logout
    }
  }
  jar.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<AuthUser | null> {
  if (!isDatabaseConfigured()) return null;
  const jar = await cookies();
  const rawToken = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  try {
    const db = getDb();
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();
    const rows = await db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
        email: schema.users.email,
        name: schema.users.name,
      })
      .from(schema.authSessions)
      .innerJoin(schema.users, eq(schema.authSessions.userId, schema.users.id))
      .where(
        and(
          eq(schema.authSessions.tokenHash, tokenHash),
          gt(schema.authSessions.expiresAt, now)
        )
      )
      .limit(1);
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function requireAuthUser(): Promise<AuthUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}
