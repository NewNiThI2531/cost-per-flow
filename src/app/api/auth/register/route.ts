import { NextResponse } from "next/server";

/**
 * Public self-registration is intentionally disabled for private multi-user use.
 */
export async function POST() {
  return NextResponse.json(
    { error: "ปิดการสมัครสมาชิกสาธารณะ (ระบบใช้งานเฉพาะส่วนตัว)" },
    { status: 403 }
  );
}
