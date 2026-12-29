"use client";

import * as React from "react";
import {
  BarChart3,
  CalendarPlus,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  LayoutGrid,
  LogOut,
  ReceiptText,
  Sparkles,
  User,
  WalletCards,
} from "lucide-react";
import { useSalaryFlowStore, type AppTab } from "@/store/useSalaryFlowStore";
import { cn, downloadTextFile, formatMonthLabel, generateUUID } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SalaryFlowLogo } from "@/components/SalaryFlowLogo";
import { LoginScreen } from "@/components/LoginScreen";
import { MonthlyPlanView } from "@/components/MonthlyPlanView";
import { ActualsLedgerView } from "@/components/ActualsLedgerView";
import { TransferChecklistView } from "@/components/TransferChecklistView";
import { AnnualOverviewView } from "@/components/AnnualOverviewView";
import { AccountsBackupView } from "@/components/AccountsBackupView";

const TABS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "plan", label: "แผนรายเดือน", shortLabel: "แผนเดือน", icon: LayoutGrid },
  { id: "ledger", label: "บันทึกรายรับ-จ่ายจริง", shortLabel: "บันทึกจริง", icon: ReceiptText },
  { id: "checklist", label: "เช็คลิสต์โอนเงิน", shortLabel: "เช็กลิสต์", icon: CheckSquare },
  { id: "annual", label: "ภาพรวมทั้งปี 12 เดือน", shortLabel: "12 เดือน", icon: BarChart3 },
  { id: "accounts", label: "บัญชี & สำรองข้อมูล", shortLabel: "บัญชี", icon: WalletCards },
];

export function SalaryFlowApp() {
  const {
    state,
    activeTab,
    cloudConfigured,
    authUser,
    isLoading,
    error,
    toast,
    hydrate,
    setActiveTab,
    setActiveYearMonth,
    saveMonth,
    upsertBudgetItem,
    deleteBudgetItem,
    toggleItemTransferred,
    upsertTransaction,
    deleteTransaction,
    upsertAccount,
    exportJson,
    importJson,
    resetToSeed,
    login,
    logout,
    showToast,
    clearToast,
  } = useSalaryFlowStore();

  const [onboardingBusy, setOnboardingBusy] = React.useState(false);
  const onboardingFileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (isLoading || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#e6ebf0]">
        <div className="rounded-[8px] border border-[#d2dbe3] bg-[#f1f4f7] px-6 py-5 text-center space-y-2 shadow-sm">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-[#1b7fb3] border-t-transparent" />
          <p className="text-sm font-medium text-[#162433]">กำลังโหลดข้อมูล FlowX...</p>
          {error && <p className="text-xs text-[#8e4159]">{error}</p>}
        </div>
      </div>
    );
  }

  // Require login when cloud database is configured
  if (cloudConfigured && !authUser) {
    return <LoginScreen onLogin={login} />;
  }

  const sortedMonths = [...state.months].sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));
  const activeIdx = Math.max(
    0,
    sortedMonths.findIndex((m) => m.yearMonth === state.activeYearMonth)
  );
  const activeMonth = sortedMonths[activeIdx] ?? sortedMonths[0] ?? null;
  const activeItems = activeMonth
    ? state.budgetItems.filter((i) => i.monthId === activeMonth.id)
    : [];

  function stepMonth(delta: number) {
    const nextIdx = activeIdx + delta;
    if (nextIdx >= 0 && nextIdx < sortedMonths.length) {
      const target = sortedMonths[nextIdx];
      if (target) void setActiveYearMonth(target.yearMonth);
    }
  }

  async function handleQuickExportJson() {
    const json = await exportJson();
    downloadTextFile(
      `flowx-backup-${new Date().toISOString().slice(0, 10)}.json`,
      json,
      "application/json;charset=utf-8"
    );
    showToast("ส่งออก JSON สำเร็จ", "success");
  }

  async function handleStartBlankMonths(count: 1 | 12) {
    setOnboardingBusy(true);
    try {
      const now = new Date();
      const year = now.getFullYear();
      const currentMonthNum = now.getMonth() + 1;
      const targetYearMonths: string[] =
        count === 1
          ? [`${year}-${String(currentMonthNum).padStart(2, "0")}`]
          : Array.from({ length: 12 }, (_, idx) => `${year}-${String(idx + 1).padStart(2, "0")}`);

      for (const ym of targetYearMonths) {
        await saveMonth({
          id: generateUUID(),
          yearMonth: ym,
          grossIncome: 0,
          extraIncome: 0,
          pvdRatePct: 0,
          ssoRatePct: 5,
          ssoCap: 750,
          enableSso: true,
          note: "",
        });
      }
      const focusYm = `${year}-${String(currentMonthNum).padStart(2, "0")}`;
      await setActiveYearMonth(focusYm);
      showToast(
        count === 1
          ? "สร้างแผนเดือนปัจจุบันเปล่าเรียบร้อย เริ่มกรอกข้อมูลได้เลย!"
          : `สร้างโครงเปล่าทั้งปี ${year} (12 เดือน) เรียบร้อยแล้ว!`,
        "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "ไม่สามารถสร้างแผนเริ่มต้นได้", "error");
    } finally {
      setOnboardingBusy(false);
    }
  }

  async function handleOnboardingImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setOnboardingBusy(true);
    try {
      const raw = await file.text();
      await importJson(raw);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "นำเข้าไฟล์ JSON ไม่สำเร็จ", "error");
    } finally {
      setOnboardingBusy(false);
      e.target.value = "";
    }
  }

  return (
    <div className="min-h-screen bg-[#e6ebf0] text-[#162433]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#c9d4de] bg-[#f1f4f7]/95 backdrop-blur-sm pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[1380px] px-3 sm:px-6">
          <div className="flex h-14 items-center justify-between gap-2 sm:gap-3">
            {/* Brand */}
            <div className="flex items-center gap-2 min-w-0 shrink-0">
              <SalaryFlowLogo size={30} />
              <div className="leading-tight min-w-0 hidden xs:block sm:block">
                <p className="text-sm font-bold tracking-tight text-[#0c1d2c] truncate">
                  FlowX
                </p>
                <p className="text-[10px] text-[#526477] hidden lg:block">
                  Personal Monthly Budget Engine
                </p>
              </div>
            </div>

            {/* Month Switcher — touch-friendly on iPhone 13, S26 FE & iPad 10 */}
            {activeMonth ? (
              <div className="flex items-center gap-0.5 sm:gap-1 rounded-[6px] border border-[#c9d4de] bg-white p-0.5 min-w-0">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  disabled={activeIdx <= 0}
                  className="flex h-9 w-9 md:h-7 md:w-7 items-center justify-center rounded-[4px] text-[#415569] hover:bg-[#e9eef3] active:bg-[#dce3ea] disabled:opacity-35 cursor-pointer shrink-0"
                  aria-label="เดือนก่อนหน้า"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  value={activeMonth.yearMonth}
                  onChange={(e) => void setActiveYearMonth(e.target.value)}
                  className="h-9 md:h-7 bg-transparent px-1.5 sm:px-2 text-xs font-semibold text-[#133e63] focus:outline-none cursor-pointer truncate max-w-[150px] sm:max-w-none"
                  aria-label="เลือกเดือน"
                >
                  {sortedMonths.map((m) => (
                    <option key={m.id} value={m.yearMonth}>
                      {formatMonthLabel(m.yearMonth, "long")}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  disabled={activeIdx >= sortedMonths.length - 1}
                  className="flex h-9 w-9 md:h-7 md:w-7 items-center justify-center rounded-[4px] text-[#415569] hover:bg-[#e9eef3] active:bg-[#dce3ea] disabled:opacity-35 cursor-pointer shrink-0"
                  aria-label="เดือนถัดไป"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="text-xs font-medium text-[#526477]">ยังไม่มีข้อมูลเดือน</div>
            )}

            {/* Mobile Quick Logout (< md) */}
            {authUser && (
              <button
                type="button"
                onClick={() => void logout()}
                className="md:hidden flex h-9 w-9 items-center justify-center rounded-[6px] border border-[#c9d4de] bg-white text-[#526477] active:bg-[#f5e6eb] active:text-[#8e4159] shrink-0 cursor-pointer"
                title="ออกจากระบบ"
                aria-label="ออกจากระบบ"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}

            {/* Tablet & Desktop Quick Backup & User Session */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => void handleQuickExportJson()}>
                <Download className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Export JSON</span>
                <span className="lg:hidden">Export</span>
              </Button>
              {authUser && (
                <div className="flex items-center gap-1.5 rounded-[4px] border border-[#c9d4de] bg-white pl-2 pr-1 py-0.5">
                  <User className="h-3.5 w-3.5 text-[#1b7fb3]" />
                  <span className="text-xs font-semibold text-[#133e63] max-w-[110px] truncate">
                    {authUser.displayName || authUser.username}
                  </span>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="rounded-[3px] p-1 text-[#526477] hover:bg-[#f5e6eb] hover:text-[#8e4159] cursor-pointer"
                    title="ออกจากระบบ"
                    aria-label="ออกจากระบบ"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Primary Navigation Tabs (iPad Gen 10 & Desktop: md+) */}
          <nav
            className="hidden md:flex -mb-px items-center gap-1 overflow-x-auto no-scrollbar pb-0"
            aria-label="เมนูหลัก"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer",
                    active
                      ? "border-[#1b7fb3] text-[#133e63] bg-white/60"
                      : "border-transparent text-[#526477] hover:text-[#162433] hover:bg-[#e9eef3]/70"
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5", active ? "text-[#1b7fb3]" : "text-[#6c7f92]")} />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1380px] px-3 py-4 sm:px-6 sm:py-5 pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-14">
        {activeTab === "plan" && activeMonth && (
          <MonthlyPlanView
            month={activeMonth}
            items={activeItems}
            accounts={state.accounts}
            onSaveMonth={saveMonth}
            onUpsertItem={upsertBudgetItem}
            onDeleteItem={deleteBudgetItem}
          />
        )}

        {activeTab === "plan" && !activeMonth && (
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="hero-gradient rounded-[10px] p-5 sm:p-6 text-white shadow-sm">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-[#7de0be] shrink-0" />
                <h2 className="text-base sm:text-lg font-bold tracking-tight">
                  ยินดีต้อนรับสู่ FlowX{authUser ? ` · ${authUser.displayName || authUser.username}` : ""}
                </h2>
              </div>
              <p className="mt-1.5 text-xs sm:text-sm text-white/80 leading-relaxed">
                พื้นที่วางแผนการเงินของคุณยังว่างอยู่ ข้อมูลทั้งหมดแยกเป็นส่วนตัวเฉพาะบัญชีนี้ — เลือกวิธีเริ่มต้นที่สะดวกได้เลยครับ
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Option 1: Start Blank & Fill Manually */}
              <div className="rounded-[8px] border border-[#c9d4de] bg-white p-5 flex flex-col justify-between gap-4 shadow-xs">
                <div className="space-y-1.5">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#e1f0f8] text-[#1b7fb3]">
                    <CalendarPlus className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[#162433]">
                    เริ่มกรอกข้อมูลเอง (เดือนเปล่า)
                  </h3>
                  <p className="text-xs text-[#526477] leading-relaxed">
                    สร้างแผนเดือนว่างๆ เพื่อกรอกเงินเดือน รายการค่าใช้จ่าย และบัญชีโอนของคุณเองตั้งแต่ต้น
                  </p>
                </div>
                <div className="space-y-2">
                  <Button
                    className="w-full h-10"
                    disabled={onboardingBusy}
                    onClick={() => void handleStartBlankMonths(1)}
                  >
                    <CalendarPlus className="h-4 w-4" />
                    {onboardingBusy ? "กำลังสร้างแผน..." : "สร้างเดือนปัจจุบัน (1 เดือน)"}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full h-9 text-xs"
                    disabled={onboardingBusy}
                    onClick={() => void handleStartBlankMonths(12)}
                  >
                    สร้างโครงเปล่าทั้งปี (12 เดือน)
                  </Button>
                </div>
              </div>

              {/* Option 2: Import JSON */}
              <div className="rounded-[8px] border border-[#c9d4de] bg-white p-5 flex flex-col justify-between gap-4 shadow-xs">
                <div className="space-y-1.5">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[#f5e6eb] text-[#b55d78]">
                    <FileUp className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[#162433]">
                    นำเข้าข้อมูลจากไฟล์ JSON
                  </h3>
                  <p className="text-xs text-[#526477] leading-relaxed">
                    มีไฟล์สำรองข้อมูล `.json` อยู่แล้ว? อัปโหลดเข้าบัญชีของคุณได้ทันที (ไม่กระทบข้อมูลบัญชีอื่น)
                  </p>
                </div>
                <div className="space-y-2">
                  <input
                    ref={onboardingFileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => void handleOnboardingImportFile(e)}
                    className="hidden"
                  />
                  <Button
                    variant="secondary"
                    className="w-full h-10"
                    disabled={onboardingBusy}
                    onClick={() => onboardingFileRef.current?.click()}
                  >
                    <FileUp className="h-4 w-4" />
                    {onboardingBusy ? "กำลังนำเข้า..." : "เลือกไฟล์ JSON เพื่อนำเข้า"}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full h-9 text-xs"
                    disabled={onboardingBusy}
                    onClick={() => setActiveTab("accounts")}
                  >
                    ไปหน้าจัดการบัญชี & สำรองข้อมูล
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "ledger" && activeMonth && (
          <ActualsLedgerView
            month={activeMonth}
            items={activeItems}
            accounts={state.accounts}
            transactions={state.transactions}
            onUpsertTx={upsertTransaction}
            onDeleteTx={deleteTransaction}
          />
        )}

        {activeTab === "checklist" && activeMonth && (
          <TransferChecklistView
            month={activeMonth}
            items={activeItems}
            accounts={state.accounts}
            onToggleTransferred={toggleItemTransferred}
            onNotify={(msg) => showToast(msg, "info")}
          />
        )}

        {activeTab === "annual" && (
          <AnnualOverviewView
            months={sortedMonths}
            budgetItems={state.budgetItems}
            activeYearMonth={activeMonth?.yearMonth ?? state.activeYearMonth}
            onSelectMonth={(ym) => {
              void setActiveYearMonth(ym);
              setActiveTab("plan");
            }}
          />
        )}

        {activeTab === "accounts" && (
          <AccountsBackupView
            state={state}
            onUpsertAccount={upsertAccount}
            onExportJson={exportJson}
            onImportJson={importJson}
            onResetSeed={resetToSeed}
            onNotify={(msg, kind) => showToast(msg, kind)}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Dock (iPhone 13 & Samsung S26 FE: < md) */}
      <nav
        aria-label="เมนูหลักมือถือ"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#c9d4de] bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(12,29,44,0.08)]"
      >
        <div className="grid grid-cols-5 gap-0.5 px-1.5 py-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-[8px] px-1 py-1 text-[10px] font-medium transition-all active:scale-95 cursor-pointer",
                  active
                    ? "bg-[#133e63] text-white shadow-sm"
                    : "text-[#526477] hover:bg-[#e9eef3]"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-white" : "text-[#6c7f92]")} />
                <span className="truncate max-w-full leading-tight">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-50 flex justify-center sm:justify-end pointer-events-none"
        >
          <button
            type="button"
            onClick={clearToast}
            className={cn(
              "pointer-events-auto flex items-center gap-2 rounded-[6px] border px-3.5 py-2.5 text-xs font-medium shadow-lg cursor-pointer max-w-full",
              toast.kind === "error"
                ? "border-[#8e4159] bg-[#b55d78] text-white"
                : toast.kind === "info"
                  ? "border-[#133e63] bg-[#133e63] text-white"
                  : "border-[#166b96] bg-[#1b7fb3] text-white"
            )}
          >
            <span className="truncate">{toast.message}</span>
          </button>
        </div>
      )}
    </div>
  );
}
