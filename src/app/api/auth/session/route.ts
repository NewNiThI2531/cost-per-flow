import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isDatabaseConfigured();
  if (!configured) {
    return NextResponse.json({ configured: false, user: null });
  }
  const user = await getSessionUser();
  return NextResponse.json({ configured: true, user });
}
