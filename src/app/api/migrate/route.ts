import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getUserStateFromDb, migrateStateToPostgres } from "@/db/service";
import { getSessionUser } from "@/lib/auth";
import { SalaryFlowStateSchema } from "@/lib/types";

export async function POST(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า DATABASE_URL ใน .env.local" },
      { status: 503 }
    );
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนย้ายข้อมูล" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = SalaryFlowStateSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: `ข้อมูลไม่ตรงตาม Schema: ${first?.path.join(".") ?? ""} ${first?.message ?? ""}`.trim(),
      },
      { status: 400 }
    );
  }

  try {
    const summary = await migrateStateToPostgres(user.id, parsed.data);
    const state = await getUserStateFromDb(user.id);
    return NextResponse.json({ ok: true, summary, state });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Migration failed" },
      { status: 500 }
    );
  }
}
