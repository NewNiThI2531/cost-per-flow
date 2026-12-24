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

const TABS: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "plan", label: "แผนรายเดือน", icon: LayoutGrid },
  { id: "ledger", label: "บันทึกรายรับ-จ่ายจริง", icon: ReceiptText },
  { id: "checklist", label: "เช็คลิสต์โอนเงิน", icon: CheckSquare },
  { id: "annual", label: "ภาพรวมทั้งปี 12 เดือน", icon: BarChart3 },
  { id: "accounts", label: "บัญชี & สำรองข้อมูล", icon: WalletCards },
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
      <header className="sticky top-0 z-30 border-b border-[#c9d4de] bg-[#f1f4f7]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
          <div className="flex h-14 items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-2.5 min-w-0">
              <SalaryFlowLogo size={32} />
              <div className="leading-tight min-w-0">
                <p className="text-sm font-bold tracking-tight text-[#0c1d2c] truncate">
                  SalaryFlow
                </p>
                <p className="text-[10px] text-[#526477] hidden sm:block">
                  Local-First · DB-Ready Budget Engine
                </p>
              </div>
            </div>

            {/* Month Switcher */}
            {activeMonth ? (
              <div className="flex items-center gap-1 rounded-[4px] border border-[#c9d4de] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  disabled={activeIdx <= 0}
                  className="flex h-7 w-7 items-center justify-center rounded-[3px] text-[#415569] hover:bg-[#e9eef3] disabled:opacity-35 cursor-pointer"
                  aria-label="เดือนก่อนหน้า"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  value={activeMonth.yearMonth}
                  onChange={(e) => void setActiveYearMonth(e.target.value)}
                  className="h-7 bg-transparent px-2 text-xs font-semibold text-[#133e63] focus:outline-none cursor-pointer"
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
                  className="flex h-7 w-7 items-center justify-center rounded-[3px] text-[#415569] hover:bg-[#e9eef3] disabled:opacity-35 cursor-pointer"
                  aria-label="เดือนถัดไป"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="text-xs font-medium text-[#526477]">ยังไม่มีข้อมูลเดือน</div>
            )}

            {/* Quick Backup & User Session */}
            <div className="hidden md:flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => void handleQuickExportJson()}>
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </Button>
              {authUser && (
                <div className="flex items-center gap-1.5 rounded-[4px] border border-[#c9d4de] bg-white pl-2 pr-1 py-0.5">
                  <User className="h-3.5 w-3.5 text-[#1b7fb3]" />
                  <span className="text-xs font-semibold text-[#133e63]">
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

          {/* Primary Navigation Tabs */}
          <nav className="-mb-px flex items-center gap-1 overflow-x-auto pb-0" aria-label="เมนูหลัก">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer",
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
      <main className="mx-auto max-w-[1380px] px-4 py-5 sm:px-6 pb-14">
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

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <button
            type="button"
            onClick={clearToast}
            className={cn(
              "flex items-center gap-2 rounded-[4px] border px-3.5 py-2 text-xs font-medium shadow-lg cursor-pointer",
              toast.kind === "error"
                ? "border-[#8e4159] bg-[#b55d78] text-white"
                : toast.kind === "info"
                  ? "border-[#133e63] bg-[#133e63] text-white"
                  : "border-[#166b96] bg-[#1b7fb3] text-white"
            )}
          >
            {toast.message}
          </button>
        </div>
      )}
    </div>
  );
}
