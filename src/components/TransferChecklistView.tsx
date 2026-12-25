"use client";

import * as React from "react";
import { Check, CheckCircle2, Copy, Circle } from "lucide-react";
import { computeMonthFlow, type ComputedBudgetItem } from "@/lib/engine";
import { CATEGORY_META, type Account, type BudgetItem, type MonthPlan } from "@/lib/types";
import { cn, formatMonthLabel, formatTHB } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/badge";

interface TransferChecklistViewProps {
  month: MonthPlan;
  items: BudgetItem[];
  accounts: Account[];
  onToggleTransferred: (itemId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function TransferChecklistView({
  month,
  items,
  accounts,
  onToggleTransferred,
  onNotify,
}: TransferChecklistViewProps) {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const calc = React.useMemo(() => computeMonthFlow(month, items), [month, items]);
  const transferEntries = React.useMemo(
    () =>
      calc.items.filter(
        (e) => e.classification === "transfer" && e.installmentActive && e.amount > 0
      ),
    [calc.items]
  );

  const totalCount = transferEntries.length;
  const doneCount = transferEntries.filter((e) => e.item.isTransferred).length;
  const progressPct =
    calc.transfers > 0 ? Math.min(100, (calc.transferredAmount / calc.transfers) * 100) : 0;

  const groupedByAccount = React.useMemo(() => {
    const map = new Map<string, { account: Account | null; entries: ComputedBudgetItem[]; total: number; done: number }>();
    for (const entry of transferEntries) {
      const key = entry.item.accountId ?? "__unassigned__";
      if (!map.has(key)) {
        const account = accounts.find((a) => a.id === entry.item.accountId) ?? null;
        map.set(key, { account, entries: [], total: 0, done: 0 });
      }
      const bucket = map.get(key)!;
      bucket.entries.push(entry);
      bucket.total += entry.amount;
      if (entry.item.isTransferred) bucket.done += entry.amount;
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [transferEntries, accounts]);

  async function handleCopyAccount(acc: Account) {
    try {
      await navigator.clipboard.writeText(acc.accountNumber);
      setCopiedId(acc.id);
      onNotify(`คัดลอกเลขบัญชี ${acc.accountNumber} แล้ว`);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify("ไม่สามารถคัดลอกได้");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#162433]">
            เช็คลิสต์โอนเงิน · {formatMonthLabel(month.yearMonth, "long")}
          </h1>
          <p className="text-xs text-[#526477]">
            รวมยอดที่ต้องโอนแยกตามบัญชีปลายทาง พร้อมติ๊กติดตามสถานะ
          </p>
        </div>
        <Badge variant={doneCount === totalCount && totalCount > 0 ? "success" : "default"} className="text-xs px-2.5 py-1">
          โอนแล้ว {doneCount}/{totalCount} รายการ
        </Badge>
      </div>

      {/* Progress summary card */}
      <Card className="p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
          <div>
            <p className="text-[11px] text-[#526477]">โอนแล้ว</p>
            <p className="text-xl sm:text-2xl font-bold tabular-nums text-[#1b634b]">
              {formatTHB(calc.transferredAmount)}
            </p>
          </div>
          <div className="text-right sm:text-left">
            <p className="text-[11px] text-[#526477]">คงเหลือที่ต้องโอน</p>
            <p className="text-xl sm:text-2xl font-bold tabular-nums text-[#8e4159]">
              {formatTHB(calc.pendingTransferAmount)}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 flex items-baseline justify-between sm:block border-t border-[#dde4ec] pt-2 sm:border-t-0 sm:pt-0 sm:text-right">
            <p className="text-[11px] text-[#526477]">ยอดโอนตามแผนรวม</p>
            <p className="text-lg sm:text-2xl font-bold tabular-nums text-[#133e63]">
              {formatTHB(calc.transfers)}
            </p>
          </div>
        </div>
        <div className="space-y-1">
          <div className="h-2.5 w-full overflow-hidden rounded-[2px] bg-[#d3dce5]">
            <div
              className="h-full bg-[#1b7fb3] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-[#526477] text-right tabular-nums">
            ความคืบหน้า {progressPct.toFixed(1)}%
          </p>
        </div>
      </Card>

      {/* Account buckets — 1-col on iPhone 13 / S26 FE, 2-col on iPad 10 & Desktop */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-2">
        {groupedByAccount.map((bucket) => {
          const allDone = bucket.entries.every((e) => e.item.isTransferred);
          const color = bucket.account?.color ?? "#526477";

          return (
            <Card key={bucket.account?.id ?? "__unassigned__"} className="overflow-hidden">
              <div
                className="flex items-start justify-between gap-3 border-b border-[#d2dbe3] bg-white px-4 py-3"
                style={{ borderTop: `3px solid ${color}` }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-[#162433] truncate">
                      {bucket.account?.name ?? "ไม่ระบุบัญชีปลายทาง"}
                    </h2>
                    {allDone && <CheckCircle2 className="h-4 w-4 text-[#1b634b] shrink-0" />}
                  </div>
                  {bucket.account && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#526477]">
                      <span>{bucket.account.bank}</span>
                      <span className="font-mono text-[11px] sm:text-xs">{bucket.account.accountNumber}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopyAccount(bucket.account!)}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-[#cdd7e1] bg-[#e9eef3] px-2 py-1 text-[11px] sm:text-[10px] font-medium text-[#32465a] hover:bg-[#dce3ea] active:scale-95 cursor-pointer"
                      >
                        {copiedId === bucket.account.id ? (
                          <>
                            <Check className="h-2.5 w-2.5 text-[#1b634b]" /> คัดลอกแล้ว
                          </>
                        ) : (
                          <>
                            <Copy className="h-2.5 w-2.5" /> คัดลอก
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="text-base font-bold tabular-nums text-[#133e63]">
                    {formatTHB(bucket.total)}
                  </p>
                  <p className="text-[11px] text-[#526477] tabular-nums">
                    โอนแล้ว {formatTHB(bucket.done)}
                  </p>
                </div>
              </div>

              <div className="p-2.5 space-y-1.5">
                {bucket.entries.map((entry) => {
                  const checked = entry.item.isTransferred;
                  return (
                    <button
                      key={entry.item.id}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => void onToggleTransferred(entry.item.id)}
                      className={cn(
                        "flex w-full min-h-[54px] items-center justify-between gap-3 rounded-[6px] border px-3 py-2.5 text-left transition-all active:scale-[0.985] cursor-pointer",
                        checked
                          ? "border-[#badcd0] bg-[#e8f5f0] text-[#1b634b]"
                          : "border-[#d8e0e8] bg-[#e9eef3] text-[#162433] hover:border-[#1b7fb3] hover:bg-white"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {checked ? (
                          <CheckCircle2 className="h-5 w-5 text-[#1b634b] shrink-0" />
                        ) : (
                          <Circle className="h-5 w-5 text-[#8ea0b2] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className={cn("text-sm font-medium truncate", checked && "line-through opacity-80")}>
                            {entry.item.name}
                          </p>
                          <p className="text-[11px] text-[#526477]">
                            {CATEGORY_META[entry.item.group].label} · {entry.formulaDisplay}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold tabular-nums shrink-0">
                        {formatTHB(entry.amount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
