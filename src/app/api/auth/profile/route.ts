import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { cookies } from "next/headers";
import { getDb, isDatabaseConfigured, schema } from "@/db";
import {
  getSessionUser,
  hashPassword,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";

const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(1, "กรุณาระบุชื่อแสดงผล").max(80).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร").optional(),
});

export async function PATCH(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า DATABASE_URL" },
      { status: 503 }
    );
  }

  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const db = getDb();
  const updates: {
    displayName?: string;
    name?: string;
    passwordHash?: string;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (parsed.data.displayName) {
    updates.displayName = parsed.data.displayName;
    updates.name = parsed.data.displayName;
  }

  if (parsed.data.newPassword) {
    if (!parsed.data.currentPassword) {
      return NextResponse.json(
        { error: "กรุณากรอกรหัสผ่านปัจจุบันเพื่อเปลี่ยนรหัสผ่าน" },
        { status: 400 }
      );
    }
    const [existing] = await db
      .select({ passwordHash: schema.users.passwordHash })
      .from(schema.users)
      .where(eq(schema.users.id, sessionUser.id))
      .limit(1);

    if (!existing || !verifyPassword(parsed.data.currentPassword, existing.passwordHash)) {
      return NextResponse.json({ error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" }, { status: 401 });
    }
    updates.passwordHash = hashPassword(parsed.data.newPassword);
  }

  const [updated] = await db
    .update(schema.users)
    .set(updates)
    .where(eq(schema.users.id, sessionUser.id))
    .returning({
      id: schema.users.id,
      username: schema.users.username,
      displayName: schema.users.displayName,
      email: schema.users.email,
      name: schema.users.name,
    });

  // Revoke other active sessions after password change
  if (parsed.data.newPassword) {
    const jar = await cookies();
    const rawToken = jar.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      const currentHash = hashSessionToken(rawToken);
      await db
        .delete(schema.authSessions)
        .where(
          and(
            eq(schema.authSessions.userId, sessionUser.id),
            ne(schema.authSessions.tokenHash, currentHash)
          )
        );
    }
  }

  return NextResponse.json({ user: updated });
}
