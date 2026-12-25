import { NextResponse } from "next/server";
import { z } from "zod";
import { isDatabaseConfigured } from "@/db";
import { deleteTransactionInDb, upsertTransactionInDb } from "@/db/service";
import { getSessionUser } from "@/lib/auth";
import { TransactionSchema } from "@/lib/types";

const UuidSchema = z.string().uuid();

export async function PUT(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const parsed = TransactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid transaction" }, { status: 400 });
  }
  const saved = await upsertTransactionInDb(user.id, parsed.data);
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
  const validId = UuidSchema.safeParse(id);
  if (!validId.success) {
    return NextResponse.json({ error: "Invalid id parameter" }, { status: 400 });
  }
  await deleteTransactionInDb(user.id, validId.data);
  return NextResponse.json({ ok: true });
}
