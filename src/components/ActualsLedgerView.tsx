"use client";

import * as React from "react";
import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight, Plus, Search, Trash2, Edit3 } from "lucide-react";
import { computeMonthFlow } from "@/lib/engine";
import {
  CATEGORY_META,
  type Account,
  type BudgetItem,
  type CategoryGroup,
  type MonthPlan,
  type Transaction,
  type TransactionType,
} from "@/lib/types";
import { cn, formatMonthLabel, formatTHB, generateUUID } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label, Sheet, SheetContent } from "@/components/ui/sheet";

interface ActualsLedgerViewProps {
  month: MonthPlan;
  items: BudgetItem[];
  accounts: Account[];
  transactions: Transaction[];
  onUpsertTx: (tx: Transaction) => Promise<void>;
  onDeleteTx: (txId: string) => Promise<void>;
}

const GROUPS = Object.keys(CATEGORY_META) as CategoryGroup[];

export function ActualsLedgerView({
  month,
  items,
  accounts,
  transactions,
  onUpsertTx,
  onDeleteTx,
}: ActualsLedgerViewProps) {
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<"all" | TransactionType>("all");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Transaction | null>(null);

  const monthTxs = React.useMemo(
    () =>
      transactions
        .filter((t) => t.yearMonth === month.yearMonth)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, month.yearMonth]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthTxs.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.note.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [monthTxs, search, typeFilter]);

  const calc = React.useMemo(() => computeMonthFlow(month, items), [month, items]);
  const accountMap = React.useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const totals = React.useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfer = 0;
    for (const t of monthTxs) {
      if (t.type === "income") income += t.amount;
      else if (t.type === "expense") expense += t.amount;
      else transfer += t.amount;
    }
    return { income, expense, transfer, net: income - expense - transfer };
  }, [monthTxs]);

  // Plan vs actual per category (excluding source deduction)
  const vsPlan = React.useMemo(() => {
    const actualByGroup = new Map<CategoryGroup, number>();
    for (const t of monthTxs) {
      if (t.type === "income") continue;
      actualByGroup.set(t.group, (actualByGroup.get(t.group) ?? 0) + t.amount);
    }
    return GROUPS.filter((g) => g !== "source_deduction").map((g) => {
      const planned = calc.groupTotals[g].total;
      const actual = actualByGroup.get(g) ?? 0;
      return {
        group: g,
        label: CATEGORY_META[g].label,
        planned,
        actual,
        pct: planned > 0 ? Math.min(100, (actual / planned) * 100) : actual > 0 ? 100 : 0,
        over: actual > planned && planned > 0,
      };
    });
  }, [monthTxs, calc.groupTotals]);

  const [draft, setDraft] = React.useState<Transaction>({
    id: "",
    yearMonth: month.yearMonth,
    date: `${month.yearMonth}-01`,
    type: "expense",
    amount: 0,
    title: "",
    group: "living_food",
    accountId: accounts[0]?.id ?? null,
    budgetItemId: null,
    note: "",
  });

  function openNew() {
    setEditing(null);
    setDraft({
      id: generateUUID(),
      yearMonth: month.yearMonth,
      date: `${month.yearMonth}-24`,
      type: "expense",
      amount: 0,
      title: "",
      group: "living_food",
      accountId: accounts.find((a) => a.type === "wallet")?.id ?? accounts[0]?.id ?? null,
      budgetItemId: null,
      note: "",
    });
    setDrawerOpen(true);
  }

  function openEdit(tx: Transaction) {
    setEditing(tx);
    setDraft(structuredClone(tx));
    setDrawerOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim() || draft.amount <= 0) return;
    await onUpsertTx({
      ...draft,
      yearMonth: draft.date.slice(0, 7),
      title: draft.title.trim(),
    });
    setDrawerOpen(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#162433]">
            บันทึกรายรับ-จ่ายจริง · {formatMonthLabel(month.yearMonth, "long")}
          </h1>
          <p className="text-xs text-[#526477]">
            ติดตามรายการที่เกิดขึ้นจริงเทียบกับแผนจัดสรรรายเดือน
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          เพิ่มรายการจริง
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-3.5 border-l-4 border-l-[#1b634b]">
          <p className="text-[11px] font-medium text-[#526477]">รายรับจริง (Income)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#1b634b]">
            {formatTHB(totals.income)}
          </p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-[#b55d78]">
          <p className="text-[11px] font-medium text-[#526477]">รายจ่ายจริง (Expense)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#8e4159]">
            {formatTHB(totals.expense)}
          </p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-[#1b7fb3]">
          <p className="text-[11px] font-medium text-[#526477]">โอนจัดสรรจริง (Transfer)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#133e63]">
            {formatTHB(totals.transfer)}
          </p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-[#133e63]">
          <p className="text-[11px] font-medium text-[#526477]">กระแสเงินสดสุทธิจริง</p>
          <p className={cn("mt-1 text-xl font-bold tabular-nums", totals.net >= 0 ? "text-[#162433]" : "text-[#8e4159]")}>
            {formatTHB(totals.net, { showSign: true })}
          </p>
        </Card>
      </div>

      {/* Plan vs Actual bars */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#162433]">เทียบแผนกับใช้จริงตามหมวดหมู่</h2>
          <Badge variant="muted">{monthTxs.length} รายการ</Badge>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {vsPlan.map((row) => (
            <div key={row.group} className="rounded-[4px] border border-[#d8e0e8] bg-[#e9eef3] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#162433] truncate">{row.label}</span>
                <span className={cn("tabular-nums font-semibold", row.over ? "text-[#8e4159]" : "text-[#133e63]")}>
                  {formatTHB(row.actual)} / {formatTHB(row.planned)}
                </span>
              </div>
              <div className="h-2 w-full rounded-[2px] bg-[#d3dce5] overflow-hidden">
                <div
                  className={cn("h-full transition-all", row.over ? "bg-[#b55d78]" : "bg-[#1b7fb3]")}
                  style={{ width: `${row.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Filter + Responsive Mobile Cards / Tablet+Desktop Table */}
      <Card className="overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#d2dbe3] bg-white px-3.5 sm:px-4 py-2.5">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#64778a]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อรายการหรือหมายเหตุ..."
              className="pl-8 h-9 sm:h-8 text-xs"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: "all", label: "ทั้งหมด" },
                { id: "income", label: "รายรับ" },
                { id: "expense", label: "รายจ่าย" },
                { id: "transfer", label: "โอน" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={cn(
                  "flex-1 sm:flex-initial min-h-[34px] sm:min-h-0 rounded-[4px] px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer border transition-colors",
                  typeFilter === opt.id
                    ? "bg-[#133e63] text-white border-[#133e63]"
                    : "bg-[#e9eef3] text-[#415569] border-[#cdd7e1] hover:bg-white"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Touch Cards (iPhone 13 & Samsung S26 FE: < md) */}
        <div className="md:hidden divide-y divide-[#dde4ec] bg-[#f1f4f7]">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#64778a]">
              ไม่พบรายการที่บันทึกจริงในเดือนนี้
            </div>
          ) : (
            filtered.map((tx) => {
              const acc = tx.accountId ? accountMap.get(tx.accountId) : null;
              return (
                <div key={tx.id} className="px-3.5 py-3 flex items-start justify-between gap-3 bg-[#f1f4f7]">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-[4px] shrink-0",
                        tx.type === "income"
                          ? "bg-[#e0f2ec] text-[#1b634b]"
                          : tx.type === "transfer"
                            ? "bg-[#e1f0f8] text-[#1b7fb3]"
                            : "bg-[#f5e6eb] text-[#b55d78]"
                      )}
                    >
                      {tx.type === "income" ? (
                        <ArrowDownLeft className="h-3.5 w-3.5" />
                      ) : tx.type === "transfer" ? (
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#162433] truncate">{tx.title}</p>
                      <p className="text-[11px] text-[#526477] mt-0.5 truncate">
                        {tx.date} · {CATEGORY_META[tx.group].label}
                        {acc ? ` · ${acc.name}` : ""}
                      </p>
                      {tx.note && (
                        <p className="text-[11px] text-[#64778a] truncate mt-0.5">{tx.note}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span
                      className={cn(
                        "text-sm font-bold tabular-nums",
                        tx.type === "income"
                          ? "text-[#1b634b]"
                          : tx.type === "transfer"
                            ? "text-[#133e63]"
                            : "text-[#8e4159]"
                      )}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatTHB(tx.amount)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(tx)}
                        className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#cdd7e1] bg-white text-[#415569] active:bg-[#e9eef3] cursor-pointer"
                        aria-label={`แก้ไข ${tx.title}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteTx(tx.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#e3c6d0] bg-white text-[#8e4159] active:bg-[#f5e6eb] cursor-pointer"
                        aria-label={`ลบ ${tx.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#e9eef3] text-left text-[11px] font-semibold text-[#526477] border-b border-[#d2dbe3]">
              <tr>
                <th className="px-4 py-2">วันที่</th>
                <th className="px-4 py-2">รายการ</th>
                <th className="px-4 py-2">หมวดหมู่</th>
                <th className="px-4 py-2">บัญชี</th>
                <th className="px-4 py-2 text-right">จำนวนเงิน</th>
                <th className="px-4 py-2 w-20 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dde4ec] bg-[#f1f4f7]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#64778a]">
                    ไม่พบรายการที่บันทึกจริงในเดือนนี้
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const acc = tx.accountId ? accountMap.get(tx.accountId) : null;
                  return (
                    <tr key={tx.id} className="hover:bg-white transition-colors">
                      <td className="px-4 py-2.5 text-xs text-[#526477] tabular-nums whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex h-6 w-6 items-center justify-center rounded-[3px] shrink-0",
                              tx.type === "income"
                                ? "bg-[#e0f2ec] text-[#1b634b]"
                                : tx.type === "transfer"
                                  ? "bg-[#e1f0f8] text-[#1b7fb3]"
                                  : "bg-[#f5e6eb] text-[#b55d78]"
                            )}
                          >
                            {tx.type === "income" ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : tx.type === "transfer" ? (
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium text-[#162433] truncate">{tx.title}</p>
                            {tx.note && (
                              <p className="text-[11px] text-[#64778a] truncate">{tx.note}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="muted">{CATEGORY_META[tx.group].label}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#415569] whitespace-nowrap">
                        {acc?.name ?? "—"}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap",
                          tx.type === "income"
                            ? "text-[#1b634b]"
                            : tx.type === "transfer"
                              ? "text-[#133e63]"
                              : "text-[#8e4159]"
                        )}
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatTHB(tx.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(tx)}
                          className="p-1 text-[#64778a] hover:text-[#1b7fb3] cursor-pointer"
                          aria-label="แก้ไข"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteTx(tx.id)}
                          className="p-1 text-[#64778a] hover:text-[#b55d78] cursor-pointer ml-1"
                          aria-label="ลบ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add/Edit Transaction Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          title={editing ? "แก้ไขรายการจริง" : "บันทึกรายรับ-จ่ายจริง"}
          description="จัดเก็บลง Repository (UUID)"
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "expense", label: "รายจ่าย" },
                  { id: "income", label: "รายรับ" },
                  { id: "transfer", label: "โอนเงิน" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, type: opt.id })}
                  className={cn(
                    "rounded-[4px] border py-2 text-xs font-semibold cursor-pointer transition-colors",
                    draft.type === opt.id
                      ? opt.id === "expense"
                        ? "bg-[#b55d78] text-white border-[#8e4159]"
                        : opt.id === "income"
                          ? "bg-[#1b634b] text-white border-[#144a38]"
                          : "bg-[#1b7fb3] text-white border-[#135c82]"
                      : "bg-white text-[#415569] border-[#c9d4de]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tx-title">ชื่อรายการ</Label>
              <Input
                id="tx-title"
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="เช่น ค่าอาหารกลางวัน, เงินเดือนเข้า"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tx-amount">จำนวนเงิน (บาท)</Label>
                <Input
                  id="tx-amount"
                  type="number"
                  min={0.01}
                  step="any"
                  required
                  value={draft.amount || ""}
                  onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tx-date">วันที่</Label>
                <Input
                  id="tx-date"
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tx-group">หมวดหมู่</Label>
                <Select
                  id="tx-group"
                  value={draft.group}
                  onChange={(e) => setDraft({ ...draft, group: e.target.value as CategoryGroup })}
                >
                  {GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {CATEGORY_META[g].label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tx-acc">บัญชี</Label>
                <Select
                  id="tx-acc"
                  value={draft.accountId ?? ""}
                  onChange={(e) => setDraft({ ...draft, accountId: e.target.value || null })}
                >
                  <option value="">ไม่ระบุ</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tx-note">หมายเหตุ</Label>
              <Textarea
                id="tx-note"
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#d2dbe3]">
              <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                ยกเลิก
              </Button>
              <Button type="submit">บันทึก</Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
