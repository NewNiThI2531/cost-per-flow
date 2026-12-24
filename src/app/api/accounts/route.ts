import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { upsertAccountInDb } from "@/db/service";
import { getSessionUser } from "@/lib/auth";
import { AccountSchema } from "@/lib/types";

export async function PUT(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const parsed = AccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid account" }, { status: 400 });
  }
  const saved = await upsertAccountInDb(user.id, parsed.data);
  return NextResponse.json(saved);
}
