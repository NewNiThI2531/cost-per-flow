"use client";

import * as React from "react";
import {
  CalendarDays,
  CheckCircle2,
  Edit3,
  Plus,
  Settings2,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { computeMonthFlow } from "@/lib/engine";
import {
  CATEGORY_META,
  FORMULA_META,
  type Account,
  type BudgetItem,
  type CategoryGroup,
  type MonthPlan,
} from "@/lib/types";
import { cn, formatMonthLabel, formatTHB } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label, Sheet, SheetContent, Switch } from "@/components/ui/sheet";
import { BudgetItemDrawer } from "@/components/BudgetItemDrawer";
import { ScheduleCalendar } from "@/components/ScheduleCalendar";

interface MonthlyPlanViewProps {
  month: MonthPlan;
  items: BudgetItem[];
  accounts: Account[];
  onSaveMonth: (month: MonthPlan) => Promise<void>;
  onUpsertItem: (item: BudgetItem) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

const ORDERED_GROUPS: CategoryGroup[] = (
  Object.keys(CATEGORY_META) as CategoryGroup[]
).sort((a, b) => CATEGORY_META[a].order - CATEGORY_META[b].order);

export function MonthlyPlanView({
  month,
  items,
  accounts,
  onSaveMonth,
  onUpsertItem,
  onDeleteItem,
}: MonthlyPlanViewProps) {
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<BudgetItem | null>(null);
  const [defaultGroup, setDefaultGroup] = React.useState<CategoryGroup>("fixed_bills");
  const [monthDrawerOpen, setMonthDrawerOpen] = React.useState(false);
  const [monthDraft, setMonthDraft] = React.useState<MonthPlan>(month);
  const [activeCalendarItemId, setActiveCalendarItemId] = React.useState<string | null>(null);

  React.useEffect(() => {
    setMonthDraft(month);
  }, [month]);

  const calc = React.useMemo(() => computeMonthFlow(month, items), [month, items]);
  const accountMap = React.useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );

  const scheduleItems = React.useMemo(
    () => calc.items.filter((e) => e.item.formulaType === "schedule"),
    [calc.items]
  );

  const activeCalendarEntry = React.useMemo(() => {
    if (activeCalendarItemId) {
      const hit = scheduleItems.find((s) => s.item.id === activeCalendarItemId);
      if (hit) return hit;
    }
    return scheduleItems[0] ?? null;
  }, [activeCalendarItemId, scheduleItems]);

  function openAdd(group: CategoryGroup) {
    setEditingItem(null);
    setDefaultGroup(group);
    setDrawerOpen(true);
  }

  function openEdit(item: BudgetItem) {
    setEditingItem(item);
    setDefaultGroup(item.group);
    setDrawerOpen(true);
  }

  async function handleSaveMonth(e: React.FormEvent) {
    e.preventDefault();
    await onSaveMonth(monthDraft);
    setMonthDrawerOpen(false);
  }

  // Stacked allocation proportions
  const denom = calc.grossIncome > 0 ? calc.grossIncome : 1;
  const pctPvd = Math.max(0, (calc.pvd / denom) * 100);
  const pctSso = Math.max(0, ((calc.ssoDeducted + calc.otherDeductedAtSource) / denom) * 100);
  const pctTransfers = Math.max(0, (calc.transfers / denom) * 100);
  const pctNet = Math.max(0, (calc.net / denom) * 100);

  return (
    <div className="space-y-4">
      {/* Hero Summary Card (8px radius, exact Ocean→Rose gradient) */}
      <section className="hero-gradient rounded-[8px] border border-[#0c1d2c]/25 p-4 sm:p-5 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[3px] bg-white/15 px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase">
                {formatMonthLabel(month.yearMonth, "long")}
              </span>
              {calc.invariantValid ? (
                <span className="inline-flex items-center gap-1 rounded-[3px] bg-[#2fa37c]/25 border border-[#72e0bb]/40 px-2 py-0.5 text-[11px] font-medium text-[#c8f7e6]">
                  <ShieldCheck className="h-3 w-3" />
                  สมดุล 100% ({formatTHB(calc.invariantSum)})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-[3px] bg-[#b55d78]/40 border border-white/40 px-2 py-0.5 text-[11px] font-medium">
                  <AlertTriangle className="h-3 w-3" />
                  Diff: {formatTHB(calc.invariantDiff, { decimals: 2 })}
                </span>
              )}
            </div>
            <p className="text-xs text-white/75 pt-1">
              คงเหลือสุทธิหลังจัดสรร (Net Remaining)
            </p>
            <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight tabular-nums">
                {formatTHB(calc.net)}
              </h1>
              <span className="text-xs text-white/75 tabular-nums">
                จากรายได้รวม {formatTHB(calc.grossIncome)}
                {calc.extraIncome > 0 ? ` (รวมเสริม ${formatTHB(calc.extraIncome)})` : ""}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="secondary"
              size="sm"
              className="h-10 sm:h-8 bg-white/15 text-white border-white/25 hover:bg-white/25 justify-center"
              onClick={() => setMonthDrawerOpen(true)}
            >
              <Settings2 className="h-3.5 w-3.5" />
              ตั้งค่าเดือนนี้
            </Button>
            <Button
              size="sm"
              className="h-10 sm:h-8 bg-white text-[#133e63] border-white hover:bg-[#e6ebf0] justify-center"
              onClick={() => openAdd("fixed_bills")}
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มรายการ
            </Button>
          </div>
        </div>

        {/* Waterfall metrics grid */}
        <div className="mt-4 sm:mt-5 grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "รายได้รวม", val: calc.grossIncome, sub: "Gross Income" },
            { label: `PVD (${calc.pvdRatePct}%)`, val: calc.pvd, sub: "กองทุนสำรองฯ" },
            { label: "ประกันสังคม", val: calc.ssoDeducted, sub: `เพดาน ${formatTHB(calc.ssoCap)}` },
            { label: "หัก ณ ที่จ่ายอื่น", val: calc.otherDeductedAtSource, sub: "ภาษี / อื่นๆ" },
            { label: "ยอดโอนจัดสรร", val: calc.transfers, sub: "Transfers" },
            { label: "คงเหลือสุทธิ", val: calc.net, sub: "Net Balance", highlight: true },
          ].map((stat) => (
            <div
              key={stat.label}
              className={cn(
                "rounded-[4px] border px-3 py-2",
                stat.highlight
                  ? "bg-white/20 border-white/35"
                  : "bg-white/10 border-white/15"
              )}
            >
              <p className="text-[11px] text-white/75 truncate">{stat.label}</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums">{formatTHB(stat.val)}</p>
              <p className="text-[10px] text-white/60 truncate">{stat.sub}</p>
            </div>
          ))}
        </div>

        {/* Segmented allocation bar */}
        <div className="mt-4">
          <div className="flex h-2 w-full overflow-hidden rounded-[2px] bg-white/15">
            <div
              className="bg-[#d6a3b5] transition-all"
              style={{ width: `${pctPvd}%` }}
              title={`PVD ${pctPvd.toFixed(1)}%`}
            />
            <div
              className="bg-[#8e4159] transition-all"
              style={{ width: `${pctSso}%` }}
              title={`หัก ณ ที่จ่าย ${pctSso.toFixed(1)}%`}
            />
            <div
              className="bg-[#3ba8dc] transition-all"
              style={{ width: `${pctTransfers}%` }}
              title={`โอนจัดสรร ${pctTransfers.toFixed(1)}%`}
            />
            <div
              className="bg-[#7de0be] transition-all"
              style={{ width: `${pctNet}%` }}
              title={`คงเหลือสุทธิ ${pctNet.toFixed(1)}%`}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-white/75">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-[2px] bg-[#d6a3b5]" /> PVD {pctPvd.toFixed(1)}%
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-[2px] bg-[#8e4159]" /> SSO+ภาษี {pctSso.toFixed(1)}%
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-[2px] bg-[#3ba8dc]" /> โอนจัดสรร {pctTransfers.toFixed(1)}%
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-[2px] bg-[#7de0be]" /> สุทธิ {pctNet.toFixed(1)}%
            </span>
            <span className="ml-auto hidden sm:inline text-white/60">
              transfers + net + sso + other + pvd = gross
            </span>
          </div>
        </div>
      </section>

      {month.note && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[#bfdced] bg-[#e1f0f8] px-3 py-2 text-xs text-[#133e63]">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#1b7fb3]" />
          <span>{month.note}</span>
        </div>
      )}

      {/* Main 2-column grid: Category cards + Interactive Schedule Calendar */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-3">
          {ORDERED_GROUPS.map((group) => {
            const meta = CATEGORY_META[group];
            const entries = calc.items.filter((e) => e.item.group === group);
            const subtotal = calc.groupTotals[group];

            return (
              <Card key={group} className="overflow-hidden">
                <div
                  className="flex items-center justify-between border-b border-[#d2dbe3] bg-white px-4 py-2.5"
                  style={{ borderLeft: `4px solid ${meta.accent}` }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="text-sm font-semibold text-[#162433] truncate">
                      {meta.label}
                    </h2>
                    <Badge variant="muted" className="hidden sm:inline-flex">
                      {meta.labelEn}
                    </Badge>
                    <span className="text-xs text-[#64778a] tabular-nums">
                      ({entries.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold tabular-nums text-[#162433]">
                      {formatTHB(subtotal.total)}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openAdd(group)}
                    >
                      <Plus className="h-3 w-3" />
                      เพิ่ม
                    </Button>
                  </div>
                </div>

                <div className="p-2.5 space-y-1.5">
                  {entries.length === 0 ? (
                    <div className="rounded-[4px] border border-dashed border-[#c8d3de] bg-[#e9eef3]/60 px-3 py-3 text-center text-xs text-[#64778a]">
                      ยังไม่มีรายการในหมวดนี้
                    </div>
                  ) : (
                    entries.map((entry) => {
                      const { item } = entry;
                      const account = item.accountId ? accountMap.get(item.accountId) : null;
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "group flex items-center justify-between gap-3 rounded-[4px] border border-[#d8e0e8] bg-[#e9eef3] px-3 py-2 transition-colors hover:border-[#1b7fb3]/60 hover:bg-white",
                            !item.enabled && "opacity-55"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Switch
                              checked={item.enabled}
                              onCheckedChange={(checked) =>
                                void onUpsertItem({ ...item, enabled: checked })
                              }
                              aria-label={`เปิด/ปิด ${item.name}`}
                            />
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-medium text-[#162433] truncate">
                                  {item.name}
                                </span>
                                <Badge
                                  variant={
                                    item.isSso || item.deductedAtSource
                                      ? "rose"
                                      : item.formulaType === "schedule"
                                        ? item.scheduleKind === "trip"
                                          ? "rose"
                                          : "default"
                                        : "muted"
                                  }
                                >
                                  {FORMULA_META[item.formulaType].short}
                                </Badge>
                                {item.isSso && (
                                  <Badge variant="dark">SSO Cap</Badge>
                                )}
                                {item.installment && (
                                  <Badge variant="warning">
                                    งวด {item.installment.currentTerm}/{item.installment.totalTerms}
                                  </Badge>
                                )}
                                {item.isTransferred && entry.classification === "transfer" && (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#1b7fb3] shrink-0" />
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#526477]">
                                <span>{entry.formulaDisplay}</span>
                                {account && (
                                  <span className="inline-flex items-center gap-1">
                                    <span
                                      className="h-1.5 w-1.5 rounded-full"
                                      style={{ backgroundColor: account.color }}
                                    />
                                    {account.name}
                                  </span>
                                )}
                              </div>
                            </button>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={cn(
                                "text-sm font-semibold tabular-nums",
                                entry.classification === "transfer"
                                  ? "text-[#133e63]"
                                  : "text-[#8e4159]"
                              )}
                            >
                              {formatTHB(entry.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="rounded-[3px] p-1 text-[#64778a] hover:bg-[#e1e8ef] hover:text-[#162433] cursor-pointer"
                              aria-label={`แก้ไข ${item.name}`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        {/* Right sticky column: Interactive Schedule Calendar */}
        <aside className="xl:col-span-4 space-y-3">
          <Card className="p-3.5 xl:sticky xl:top-20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-[#1b7fb3]" />
                <h2 className="text-sm font-semibold text-[#162433]">
                  ปฏิทินจัดสรรรายวัน
                </h2>
              </div>
              <Badge variant="default">Food / Trip</Badge>
            </div>

            {scheduleItems.length === 0 ? (
              <div className="rounded-[4px] border border-dashed border-[#c8d3de] bg-[#e9eef3] p-4 text-center space-y-2">
                <p className="text-xs text-[#526477]">
                  ยังไม่มีรายการสูตรปฏิทิน (Food หรือ Trip) ในเดือนนี้
                </p>
                <Button size="sm" onClick={() => openAdd("living_food")}>
                  <Plus className="h-3.5 w-3.5" />
                  สร้างรายการปฏิทิน
                </Button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {scheduleItems.map((s) => {
                    const isActive = activeCalendarEntry?.item.id === s.item.id;
                    const isTrip = s.item.scheduleKind === "trip";
                    return (
                      <button
                        key={s.item.id}
                        type="button"
                        onClick={() => setActiveCalendarItemId(s.item.id)}
                        className={cn(
                          "rounded-[3px] border px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
                          isActive
                            ? isTrip
                              ? "bg-[#b55d78] text-white border-[#8e4159]"
                              : "bg-[#1b7fb3] text-white border-[#135c82]"
                            : "bg-[#e9eef3] text-[#32465a] border-[#cdd7e1] hover:bg-white"
                        )}
                      >
                        {s.item.name}
                      </button>
                    );
                  })}
                </div>

                {activeCalendarEntry && (
                  <ScheduleCalendar
                    yearMonth={month.yearMonth}
                    kind={activeCalendarEntry.item.scheduleKind ?? "food"}
                    rate={activeCalendarEntry.item.scheduleRate}
                    extra={activeCalendarEntry.item.scheduleExtra}
                    includeWeekends={activeCalendarEntry.item.scheduleIncludeWeekends}
                    ranges={activeCalendarEntry.item.scheduleRanges}
                    onChangeRanges={(ranges) =>
                      void onUpsertItem({
                        ...activeCalendarEntry.item,
                        enabled: ranges.length > 0 ? true : activeCalendarEntry.item.enabled,
                        scheduleRanges: ranges,
                      })
                    }
                  />
                )}
              </>
            )}

            {/* Quick Summary Breakdown */}
            <div className="rounded-[4px] border border-[#d2dbe3] bg-white p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#526477]">
                <span>โอนแล้ว (Checklist)</span>
                <span className="font-semibold text-[#1b634b] tabular-nums">
                  {formatTHB(calc.transferredAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#526477]">
                <span>รอโอนเดือนนี้</span>
                <span className="font-semibold text-[#8e4159] tabular-nums">
                  {formatTHB(calc.pendingTransferAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#e9eef3] pt-1.5 text-[#162433] font-medium">
                <span>รวมต้องโอนทั้งหมด</span>
                <span className="tabular-nums">{formatTHB(calc.transfers)}</span>
              </div>
            </div>
          </Card>
        </aside>
      </div>

      {/* Item Editor Drawer */}
      <BudgetItemDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        month={month}
        accounts={accounts}
        existingItem={editingItem}
        defaultGroup={defaultGroup}
        onSave={onUpsertItem}
        onDelete={onDeleteItem}
      />

      {/* Month Config Drawer */}
      <Sheet open={monthDrawerOpen} onOpenChange={setMonthDrawerOpen}>
        <SheetContent
          title={`ตั้งค่าเดือน ${formatMonthLabel(month.yearMonth, "long")}`}
          description="กำหนดรายได้ อัตรา PVD และเพดานประกันสังคม (SSO)"
        >
          <form onSubmit={handleSaveMonth} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="m-gross">เงินเดือนหลัก (Gross Salary)</Label>
              <Input
                id="m-gross"
                type="number"
                min={0}
                step="any"
                value={monthDraft.grossIncome}
                onChange={(e) =>
                  setMonthDraft({ ...monthDraft, grossIncome: Number(e.target.value) || 0 })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-extra">รายรับเสริม / โบนัสเดือนนี้</Label>
              <Input
                id="m-extra"
                type="number"
                min={0}
                step="any"
                value={monthDraft.extraIncome}
                onChange={(e) =>
                  setMonthDraft({ ...monthDraft, extraIncome: Number(e.target.value) || 0 })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="m-pvd">อัตรา PVD (%)</Label>
                <Input
                  id="m-pvd"
                  type="number"
                  min={0}
                  max={15}
                  step="0.5"
                  value={monthDraft.pvdRatePct}
                  onChange={(e) =>
                    setMonthDraft({ ...monthDraft, pvdRatePct: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-sso-cap">เพดาน SSO (บาท)</Label>
                <Input
                  id="m-sso-cap"
                  type="number"
                  min={0}
                  step="any"
                  value={monthDraft.ssoCap}
                  onChange={(e) =>
                    setMonthDraft({ ...monthDraft, ssoCap: Number(e.target.value) || 0 })
                  }
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-[4px] border border-[#d2dbe3] bg-white p-3">
              <div>
                <p className="text-xs font-medium text-[#162433]">หักประกันสังคม (SSO)</p>
                <p className="text-[11px] text-[#526477]">อัตรา {monthDraft.ssoRatePct}% จำกัดไม่เกิน {formatTHB(monthDraft.ssoCap)}</p>
              </div>
              <Switch
                checked={monthDraft.enableSso}
                onCheckedChange={(checked) =>
                  setMonthDraft({ ...monthDraft, enableSso: checked })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-note">บันทึกประจำเดือน</Label>
              <Textarea
                id="m-note"
                value={monthDraft.note}
                onChange={(e) => setMonthDraft({ ...monthDraft, note: e.target.value })}
                placeholder="เช่น เดือนนี้มีโบนัสหรือทริปใหญ่"
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#d2dbe3]">
              <Button type="button" variant="outline" onClick={() => setMonthDrawerOpen(false)}>
                ยกเลิก
              </Button>
              <Button type="submit">บันทึกการตั้งค่า</Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
