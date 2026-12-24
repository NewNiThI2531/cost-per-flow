import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { deleteBudgetItemInDb, upsertBudgetItemInDb } from "@/db/service";
import { getSessionUser } from "@/lib/auth";
import { BudgetItemSchema } from "@/lib/types";

export async function PUT(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const parsed = BudgetItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid budget item" }, { status: 400 });
  }
  const saved = await upsertBudgetItemInDb(user.id, parsed.data);
  return NextResponse.json(saved);
}

export async function DELETE(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id query parameter" }, { status: 400 });
  }
  await deleteBudgetItemInDb(user.id, id);
  return NextResponse.json({ ok: true });
}
