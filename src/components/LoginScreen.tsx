"use client";

import * as React from "react";
import { Lock, LogIn, ShieldCheck, User } from "lucide-react";
import { SalaryFlowLogo } from "@/components/SalaryFlowLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/sheet";

interface LoginScreenProps {
  onLogin: (username: string, password: string) => Promise<void>;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onLogin(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#e6ebf0] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#c8d3de] bg-[#f1f4f7] shadow-xl">
        {/* Hero Header */}
        <div className="hero-gradient px-6 py-7 text-white">
          <div className="flex items-center gap-3">
            <SalaryFlowLogo size={42} />
            <div>
              <h1 className="text-xl font-bold tracking-tight leading-tight">SalaryFlow</h1>
              <p className="text-xs text-white/75">
                วางแผนเงินเดือน & กระแสเงินสดส่วนตัว
              </p>
            </div>
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-[3px] border border-white/25 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/90">
            <ShieldCheck className="h-3.5 w-3.5 text-[#7de0be]" />
            Protected by Session Auth · Neon Postgres
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#162433]">เข้าสู่ระบบ</h2>
            <p className="text-xs text-[#526477]">
              กรอกชื่อผู้ใช้และรหัสผ่านเพื่อเข้าถึงข้อมูลของคุณ
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-username">ชื่อผู้ใช้ (Username)</Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6c7f92]" />
              <Input
                id="login-username"
                autoComplete="username"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอกชื่อผู้ใช้"
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">รหัสผ่าน (Password)</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6c7f92]" />
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่าน"
                className="pl-9"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-[4px] border border-[#b55d78]/45 bg-[#f5e6eb] px-3 py-2 text-xs font-medium text-[#8e4159]">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full h-10" disabled={busy}>
            <LogIn className="h-4 w-4" />
            {busy ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}
          </Button>

          <p className="text-center text-[11px] text-[#64778a]">
            เซสชันจะถูกเก็บในคุกกี้แบบ HTTP-only อย่างปลอดภัย (30 วัน)
          </p>
        </form>
      </div>
    </div>
  );
}
