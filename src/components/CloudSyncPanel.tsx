"use client";

import * as React from "react";
import { Cloud, CloudUpload, HardDrive, LogOut, ShieldCheck, Upload } from "lucide-react";
import {
  useSalaryFlowStore,
  type MigrationSummary,
} from "@/store/useSalaryFlowStore";
import { Badge, Card } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Sheet, SheetContent } from "@/components/ui/sheet";

export function CloudSyncPanel() {
  const {
    storageMode,
    cloudConfigured,
    authUser,
    login,
    register,
    logout,
    migrateToCloud,
  } = useSalaryFlowStore();

  const [authOpen, setAuthOpen] = React.useState(false);
  const [authTab, setAuthTab] = React.useState<"login" | "register">("login");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [authBusy, setAuthBusy] = React.useState(false);

  const [migrateOpen, setMigrateOpen] = React.useState(false);
  const [migrateError, setMigrateError] = React.useState<string | null>(null);
  const [migrateBusy, setMigrateBusy] = React.useState(false);
  const [summary, setSummary] = React.useState<MigrationSummary | null>(null);
  const [uploadedJson, setUploadedJson] = React.useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (authTab === "login") {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password, name.trim() || undefined);
      }
      setAuthOpen(false);
      setPassword("");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleMigrate() {
    setMigrateError(null);
    setSummary(null);
    setMigrateBusy(true);
    try {
      const result = await migrateToCloud(uploadedJson ?? undefined);
      setSummary(result);
    } catch (err) {
      setMigrateError(err instanceof Error ? err.message : "ย้ายข้อมูลไม่สำเร็จ");
    } finally {
      setMigrateBusy(false);
    }
  }

  async function handlePickJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setUploadedJson(text);
    setUploadedFileName(file.name);
    setMigrateError(null);
    e.target.value = "";
  }

  return (
    <>
      <Card className="p-4 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-[#1b7fb3]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {storageMode === "cloud" ? (
              <Cloud className="h-4 w-4 text-[#1b7fb3]" />
            ) : (
              <HardDrive className="h-4 w-4 text-[#583c59]" />
            )}
            <h2 className="text-sm font-semibold text-[#162433]">
              สถานะฐานข้อมูล (Phase 2: Neon Postgres + Drizzle)
            </h2>
            <Badge variant={storageMode === "cloud" ? "success" : "muted"}>
              {storageMode === "cloud" ? "เชื่อมต่อคลาวด์แล้ว" : "โหมดในเครื่อง (Local-First)"}
            </Badge>
            {!cloudConfigured && (
              <Badge variant="warning">รอตั้งค่า DATABASE_URL ใน .env.local</Badge>
            )}
          </div>
          <p className="text-xs text-[#526477]">
            {authUser
              ? `เข้าสู่ระบบเป็น ${authUser.name} (${authUser.email})`
              : cloudConfigured
                ? "ฐานข้อมูลพร้อมแล้ว เข้าสู่ระบบเพื่อซิงค์หรือย้ายข้อมูลขึ้นคลาวด์"
                : "เพิ่ม DATABASE_URL และ AUTH_SECRET ใน .env.local แล้วรัน npm run db:push เพื่อเปิดใช้งาน"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="rose"
            onClick={() => {
              setSummary(null);
              setMigrateError(null);
              setMigrateOpen(true);
            }}
          >
            <CloudUpload className="h-3.5 w-3.5" />
            ย้ายข้อมูลจากเครื่องนี้เข้าสู่ระบบคลาวด์
          </Button>

          {authUser ? (
            <Button size="sm" variant="outline" onClick={() => void logout()}>
              <LogOut className="h-3.5 w-3.5" />
              ออกจากระบบ
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              disabled={!cloudConfigured}
              onClick={() => {
                setAuthError(null);
                setAuthOpen(true);
              }}
            >
              เข้าสู่ระบบ / สมัคร
            </Button>
          )}
        </div>
      </Card>

      {/* Auth Drawer */}
      <Sheet open={authOpen} onOpenChange={setAuthOpen}>
        <SheetContent
          title={authTab === "login" ? "เข้าสู่ระบบ SalaryFlow" : "สร้างบัญชีใหม่"}
          description="ซิงค์ข้อมูลกับ Neon Postgres (user_id scoped)"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-[4px] bg-[#e9eef3] p-1">
              <button
                type="button"
                onClick={() => setAuthTab("login")}
                className={`rounded-[3px] py-1.5 text-xs font-semibold cursor-pointer ${
                  authTab === "login"
                    ? "bg-white text-[#133e63] shadow-sm"
                    : "text-[#526477]"
                }`}
              >
                เข้าสู่ระบบ
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("register")}
                className={`rounded-[3px] py-1.5 text-xs font-semibold cursor-pointer ${
                  authTab === "register"
                    ? "bg-white text-[#133e63] shadow-sm"
                    : "text-[#526477]"
                }`}
              >
                สมัครสมาชิก
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authTab === "register" && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name">ชื่อแสดงผล</Label>
                  <Input
                    id="auth-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="เช่น นิธิ"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="auth-email">อีเมล</Label>
                <Input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="auth-pass">รหัสผ่าน</Label>
                <Input
                  id="auth-pass"
                  type="password"
                  required
                  minLength={authTab === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="อย่างน้อย 8 ตัวอักษร"
                />
              </div>

              {authError && (
                <p className="rounded-[3px] border border-[#b55d78]/40 bg-[#f5e6eb] px-2.5 py-1.5 text-xs text-[#8e4159]">
                  {authError}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={authBusy}>
                {authBusy
                  ? "กำลังดำเนินการ..."
                  : authTab === "login"
                    ? "เข้าสู่ระบบ"
                    : "สมัครสมาชิก"}
              </Button>
            </form>
          </div>
        </SheetContent>
      </Sheet>

      {/* One-Time Migration Drawer */}
      <Sheet open={migrateOpen} onOpenChange={setMigrateOpen}>
        <SheetContent
          title="ย้ายข้อมูลจากเครื่องนี้เข้าสู่ระบบคลาวด์"
          description="ตรวจสอบด้วย Zod และ upsert ภายใน database transaction เดียว (คง UUID เดิมทั้งหมด)"
        >
          <div className="space-y-4">
            <div className="rounded-[4px] border border-[#d2dbe3] bg-white p-3 text-xs text-[#415569] space-y-1.5">
              <p className="font-semibold text-[#162433]">ขั้นตอนการทำงานแบบ Atomic:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li>อ่านข้อมูลปัจจุบันจากเครื่องนี้ หรือไฟล์ `.json` ที่อัปโหลด</li>
                <li>Validate โครงสร้างทั้งหมดด้วย Zod Schema</li>
                <li>แยกข้อมูลผ่อนชำระเป็นตาราง `installment_plans` อัตโนมัติ</li>
                <li>Upsert ด้วย UUID เดิม ป้องกันข้อมูลซ้ำแม้กดซ้ำ</li>
              </ul>
            </div>

            {!cloudConfigured && (
              <div className="rounded-[4px] border border-[#e4d0ac] bg-[#f7efe0] px-3 py-2 text-xs text-[#7c5617]">
                ยังไม่ได้ตั้งค่า <code className="font-mono">DATABASE_URL</code> ใน{" "}
                <code className="font-mono">.env.local</code> — คัดลอกค่าจาก{" "}
                <code className="font-mono">.env.example</code> และรัน{" "}
                <code className="font-mono">npm run db:push</code> ก่อนใช้งาน
              </div>
            )}

            {cloudConfigured && !authUser && (
              <div className="rounded-[4px] border border-[#bfdced] bg-[#e1f0f8] px-3 py-2 text-xs text-[#133e63] flex items-center justify-between gap-2">
                <span>กรุณาเข้าสู่ระบบก่อนย้ายข้อมูล</span>
                <Button
                  size="sm"
                  onClick={() => {
                    setMigrateOpen(false);
                    setAuthOpen(true);
                  }}
                >
                  เข้าสู่ระบบ
                </Button>
              </div>
            )}

            <div className="space-y-2">
              <Label>แหล่งข้อมูลต้นทาง (ไม่บังคับ — ค่าเริ่มต้นใช้ข้อมูลในเครื่องนี้)</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  เลือกไฟล์ .json แทน
                </Button>
                {uploadedFileName && (
                  <span className="text-xs text-[#133e63] truncate">{uploadedFileName}</span>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => void handlePickJson(e)}
                />
              </div>
            </div>

            {migrateError && (
              <p className="rounded-[3px] border border-[#b55d78]/40 bg-[#f5e6eb] px-2.5 py-2 text-xs text-[#8e4159]">
                {migrateError}
              </p>
            )}

            {summary && (
              <div className="rounded-[4px] border border-[#badcd0] bg-[#e8f5f0] p-3 space-y-2 text-xs text-[#1b634b]">
                <div className="flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="h-4 w-4" />
                  ย้ายข้อมูลเข้าสู่ Neon Postgres เรียบร้อยแล้ว
                </div>
                <div className="grid grid-cols-2 gap-1 tabular-nums">
                  <span>บัญชี: {summary.accounts}</span>
                  <span>เดือน: {summary.months}</span>
                  <span>รายการจัดสรร: {summary.budgetItems}</span>
                  <span>แผนผ่อนชำระ: {summary.installmentPlans}</span>
                  <span>รายการจริง: {summary.transactions}</span>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[#d2dbe3]">
              <Button type="button" variant="outline" onClick={() => setMigrateOpen(false)}>
                ปิด
              </Button>
              <Button
                type="button"
                disabled={migrateBusy || !cloudConfigured || !authUser}
                onClick={() => void handleMigrate()}
              >
                <CloudUpload className="h-4 w-4" />
                {migrateBusy ? "กำลังย้ายข้อมูล..." : "เริ่มย้ายข้อมูลตอนนี้"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
