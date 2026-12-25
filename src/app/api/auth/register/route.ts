import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, isDatabaseConfigured, schema } from "@/db";
import { createSession, hashPassword, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const RegisterSchema = z.object({
  username: z.string().trim().min(3).max(40).optional(),
  email: z.string().email("อีเมลไม่ถูกต้อง"),
  password: z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร"),
  name: z.string().trim().min(1, "กรุณาระบุชื่อ").max(80).optional(),
});

export async function POST(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า DATABASE_URL ใน .env.local" },
      { status: 503 }
    );
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`register:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "สมัครสมาชิกถี่เกินไป กรุณารอสักครู่" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const db = getDb();

  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ error: "อีเมลนี้ถูกใช้งานแล้ว" }, { status: 409 });
  }

  const userId = crypto.randomUUID();
  const baseUsername = (parsed.data.username ?? email.split("@")[0] ?? "user")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  const name = parsed.data.name ?? baseUsername;
  await db.insert(schema.users).values({
    id: userId,
    username: baseUsername,
    displayName: name,
    email,
    name,
    passwordHash: hashPassword(parsed.data.password),
  });

  const { token, expiresAt } = await createSession(userId);
  await setSessionCookie(token, expiresAt);

  return NextResponse.json(
    { user: { id: userId, username: baseUsername, displayName: name, email, name } },
    { status: 201 }
  );
}
