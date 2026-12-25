import { NextResponse } from "next/server";
import { z } from "zod";
import { isDatabaseConfigured } from "@/db";
import {
  deleteBudgetItemInDb,
  toggleBudgetItemTransferredInDb,
  upsertBudgetItemInDb,
} from "@/db/service";
import { getSessionUser } from "@/lib/auth";
import { BudgetItemSchema } from "@/lib/types";

const UuidSchema = z.string().uuid();
const TogglePatchSchema = z.object({
  id: z.string().uuid(),
  isTransferred: z.boolean(),
});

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

/**
 * Fast endpoint for toggling transfer checklist checkboxes in a single DB round-trip.
 */
export async function PATCH(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const parsed = TogglePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid toggle payload" }, { status: 400 });
  }
  const updated = await toggleBudgetItemTransferredInDb(
    user.id,
    parsed.data.id,
    parsed.data.isTransferred
  );
  if (!updated) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json(updated);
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
  await deleteBudgetItemInDb(user.id, validId.data);
  return NextResponse.json({ ok: true });
}
