"use client";

import * as React from "react";
import { Eye, EyeOff, Loader2, Lock, LogIn, ShieldCheck, Sparkles, User } from "lucide-react";
import { SalaryFlowLogo } from "@/components/SalaryFlowLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface LoginScreenProps {
  onLogin: (username: string, password: string) => Promise<void>;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [shakeKey, setShakeKey] = React.useState(0);
  const [busy, setBusy] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onLogin(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "เข้าสู่ระบบไม่สำเร็จ");
      setShakeKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0c1d2c] flex flex-col items-center justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {/* Ambient Floating Gradient Orbs (Ocean -> Teal -> Rose) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-flowx-orb-a absolute -top-28 -left-24 h-80 w-80 sm:h-96 sm:w-96 rounded-full bg-[#1b7fb3]/35 blur-3xl" />
        <div className="animate-flowx-orb-b absolute -bottom-32 -right-24 h-80 w-80 sm:h-[26rem] sm:w-[26rem] rounded-full bg-[#b55d78]/30 blur-3xl" />
        <div className="animate-flowx-orb-a absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-64 w-64 rounded-full bg-[#1c72a3]/20 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.65) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
      </div>

      {/* Main Card */}
      <div
        key={shakeKey}
        className={cn(
          "relative z-10 w-full max-w-md overflow-hidden rounded-[12px] border border-white/15 bg-[#f4f7fa]/95 shadow-[0_24px_64px_rgba(6,15,24,0.55)] backdrop-blur-md",
          shakeKey > 0 ? "animate-flowx-shake" : "animate-flowx-enter"
        )}
      >
        {/* Hero Header */}
        <div className="hero-gradient relative overflow-hidden px-6 py-7 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl"
          />
          <div className="relative flex items-center gap-3.5">
            <div className="animate-flowx-logo-float rounded-[14px] shadow-lg shadow-black/25 ring-1 ring-white/25">
              <SalaryFlowLogo size={46} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight leading-tight">FlowX</h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#c8f7e6]">
                  <Sparkles className="h-2.5 w-2.5" />
                  Personal
                </span>
              </div>
              <p className="mt-0.5 text-xs text-white/80">
                วางแผนเงินเดือน & กระแสเงินสดส่วนตัว
              </p>
            </div>
          </div>
          <div className="relative mt-4 inline-flex items-center gap-1.5 rounded-[4px] border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90">
            <ShieldCheck className="h-3.5 w-3.5 text-[#7de0be]" />
            Private Session · แยกข้อมูลอิสระต่อบัญชี
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="animate-flowx-enter-delay-1 space-y-1">
            <h2 className="text-sm font-semibold text-[#162433]">เข้าสู่ระบบ FlowX</h2>
            <p className="text-xs text-[#526477]">
              กรอกชื่อผู้ใช้และรหัสผ่านเพื่อเข้าถึงแผนการเงินของคุณ
            </p>
          </div>

          <div className="animate-flowx-enter-delay-1 space-y-1.5">
            <Label htmlFor="login-username">ชื่อผู้ใช้ (Username)</Label>
            <div className="group relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6c7f92] transition-colors group-focus-within:text-[#1b7fb3]" />
              <Input
                id="login-username"
                autoComplete="username"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอกชื่อผู้ใช้"
                className="h-11 pl-9.5 rounded-[6px] bg-white border-[#c9d4de] transition-all focus:border-[#1b7fb3] focus:ring-4 focus:ring-[#1b7fb3]/15"
              />
            </div>
          </div>

          <div className="animate-flowx-enter-delay-2 space-y-1.5">
            <Label htmlFor="login-password">รหัสผ่าน (Password)</Label>
            <div className="group relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6c7f92] transition-colors group-focus-within:text-[#1b7fb3]" />
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่าน"
                className="h-11 pl-9.5 pr-11 rounded-[6px] bg-white border-[#c9d4de] transition-all focus:border-[#1b7fb3] focus:ring-4 focus:ring-[#1b7fb3]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-[4px] text-[#6c7f92] hover:bg-[#e9eef3] hover:text-[#133e63] cursor-pointer"
                aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[6px] border border-[#b55d78]/45 bg-[#f5e6eb] px-3.5 py-2.5 text-xs font-medium text-[#8e4159]"
            >
              {error}
            </div>
          )}

          <div className="animate-flowx-enter-delay-3 pt-1">
            <Button
              type="submit"
              disabled={busy}
              className="group relative w-full h-11 overflow-hidden rounded-[6px] bg-gradient-to-r from-[#133e63] via-[#1b7fb3] to-[#1c72a3] text-white border-0 shadow-md shadow-[#133e63]/25 transition-all hover:brightness-110 active:scale-[0.985]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full"
              />
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังตรวจสอบ...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>เข้าสู่ระบบ</span>
                </>
              )}
            </Button>
          </div>

          <p className="text-center text-[11px] text-[#64778a]">
            เซสชันถูกเข้ารหัสในคุกกี้ HTTP-only อย่างปลอดภัย
          </p>
        </form>
      </div>
    </div>
  );
}
