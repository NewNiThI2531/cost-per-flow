import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getUserStateFromDb } from "@/db/service";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const state = await getUserStateFromDb(user.id);
  return NextResponse.json(state);
}
