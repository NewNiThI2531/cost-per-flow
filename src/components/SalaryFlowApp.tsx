"use client";

import * as React from "react";
import {
  BarChart3,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  LogOut,
  ReceiptText,
  User,
  WalletCards,
} from "lucide-react";
import { useSalaryFlowStore, type AppTab } from "@/store/useSalaryFlowStore";
import { cn, downloadTextFile, formatMonthLabel } from "@/lib/utils";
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

  React.useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (isLoading || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#e6ebf0]">
        <div className="rounded-[6px] border border-[#d2dbe3] bg-[#f1f4f7] px-6 py-5 text-center space-y-2">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-[#1b7fb3] border-t-transparent" />
          <p className="text-sm font-medium text-[#162433]">กำลังโหลดข้อมูล SalaryFlow...</p>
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
      `salaryflow-backup-${new Date().toISOString().slice(0, 10)}.json`,
      json,
      "application/json;charset=utf-8"
    );
    showToast("ส่งออก JSON สำเร็จ", "success");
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
                  SalaryFlow
                </p>
                <p className="text-[10px] text-[#526477] hidden lg:block">
                  Local-First · DB-Ready Budget Engine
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
          <div className="rounded-[6px] border border-[#d2dbe3] bg-[#f1f4f7] p-8 text-center space-y-3">
            <h2 className="text-base font-semibold text-[#162433]">
              ยังไม่มีข้อมูลเดือนในฐานข้อมูลคลาวด์
            </h2>
            <p className="text-xs text-[#526477]">
              ไปที่แท็บ บัญชี & สำรองข้อมูล เพื่อย้ายข้อมูลจากเครื่องนี้หรือไฟล์ Excel/JSON เข้าสู่ Postgres
            </p>
            <Button size="sm" onClick={() => setActiveTab("accounts")}>
              ไปที่บัญชี & สำรองข้อมูล
            </Button>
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
