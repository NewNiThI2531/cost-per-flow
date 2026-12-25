import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { getDb, isDatabaseConfigured, schema } from "@/db";
import { createSession, setSessionCookie, verifyPassword } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const LoginSchema = z.object({
  username: z.string().trim().min(1, "กรุณากรอกชื่อผู้ใช้หรืออีเมล").optional(),
  email: z.string().trim().min(1).optional(),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน"),
});

export async function POST(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า DATABASE_URL ใน .env.local" },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const identifierRaw = (parsed.data.username ?? parsed.data.email ?? "").trim();
  if (!identifierRaw) {
    return NextResponse.json({ error: "กรุณากรอกชื่อผู้ใช้หรืออีเมล" }, { status: 400 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}:${identifierRaw.toLowerCase()}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "พยายามเข้าสู่ระบบถี่เกินไป กรุณารอสักครู่" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const identifierLower = identifierRaw.toLowerCase();
  const aliasEmail = identifierLower.includes("@")
    ? identifierLower
    : `${identifierLower}@salaryflow.local`;

  const db = getDb();
  const rows = await db
    .select()
    .from(schema.users)
    .where(
      or(
        eq(schema.users.username, identifierLower),
        eq(schema.users.email, identifierLower),
        eq(schema.users.email, aliasEmail),
        eq(schema.users.name, identifierRaw)
      )
    )
    .limit(1);

  const user = rows[0];
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" }, { status: 401 });
  }

  const { token, expiresAt } = await createSession(user.id);
  await setSessionCookie(token, expiresAt);

  return NextResponse.json({
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.name || user.username,
      email: user.email,
      name: user.name,
    },
  });
}
