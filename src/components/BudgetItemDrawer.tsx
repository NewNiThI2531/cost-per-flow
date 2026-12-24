"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import {
  CATEGORY_META,
  FORMULA_META,
  type Account,
  type BudgetItem,
  type CategoryGroup,
  type FormulaType,
  type MonthPlan,
  type ScheduleKind,
} from "@/lib/types";
import { computeMonthFlow } from "@/lib/engine";
import { formatTHB, generateUUID } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label, Sheet, SheetContent, Switch } from "@/components/ui/sheet";
import { ScheduleCalendar } from "@/components/ScheduleCalendar";

interface BudgetItemDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  month: MonthPlan;
  accounts: Account[];
  existingItem: BudgetItem | null;
  defaultGroup?: CategoryGroup;
  onSave: (item: BudgetItem) => Promise<void>;
  onDelete: (itemId: string) => Promise<void>;
}

const GROUPS = Object.keys(CATEGORY_META) as CategoryGroup[];
const FORMULAS = Object.keys(FORMULA_META) as FormulaType[];

export function BudgetItemDrawer({
  open,
  onOpenChange,
  month,
  accounts,
  existingItem,
  defaultGroup = "fixed_bills",
  onSave,
  onDelete,
}: BudgetItemDrawerProps) {
  const buildDraft = React.useCallback((): BudgetItem => {
    if (existingItem) {
      return structuredClone(existingItem);
    }
    return {
      id: generateUUID(),
      monthId: month.id,
      name: "",
      group: defaultGroup,
      formulaType: defaultGroup === "trip_weekend" || defaultGroup === "living_food" ? "schedule" : "fixed",
      accountId: accounts.find((a) => a.isDefaultTransfer)?.id ?? accounts[0]?.id ?? null,
      enabled: true,
      sortOrder: 200,
      isSso: false,
      deductedAtSource: defaultGroup === "source_deduction",
      fixedAmount: 0,
      dailyUnit: 200,
      dailyQty: 20,
      dailyExtra: 0,
      scheduleKind: defaultGroup === "trip_weekend" ? "trip" : "food",
      scheduleRate: defaultGroup === "trip_weekend" ? 1500 : 280,
      scheduleExtra: 0,
      scheduleRanges: [],
      scheduleIncludeWeekends: defaultGroup === "trip_weekend",
      pctValue: 10,
      isTransferred: false,
      transferredAt: null,
      note: "",
    };
  }, [existingItem, month.id, defaultGroup, accounts]);

  const [draft, setDraft] = React.useState<BudgetItem>(buildDraft);
  const [hasInstallment, setHasInstallment] = React.useState<boolean>(Boolean(existingItem?.installment));
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      const d = buildDraft();
      setDraft(d);
      setHasInstallment(Boolean(d.installment));
    }
  }, [open, buildDraft]);

  const previewAmount = React.useMemo(() => {
    const candidate: BudgetItem = {
      ...draft,
      installment: hasInstallment
        ? draft.installment ?? { currentTerm: 1, totalTerms: 10, merchant: "" }
        : undefined,
    };
    const res = computeMonthFlow(month, [candidate]);
    return res.byItemId[candidate.id]?.amount ?? 0;
  }, [draft, hasInstallment, month]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        ...draft,
        name: draft.name.trim(),
        deductedAtSource: draft.isSso ? true : draft.deductedAtSource,
        installment: hasInstallment
          ? draft.installment ?? { currentTerm: 1, totalTerms: 10 }
          : undefined,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!existingItem) return;
    setSaving(true);
    try {
      await onDelete(existingItem.id);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title={existingItem ? "แก้ไขรายการจัดสรร" : "เพิ่มรายการจัดสรรใหม่"}
        description={`เดือน ${month.yearMonth} · ยอดคำนวณอัตโนมัติ ${formatTHB(previewAmount)}`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Preview Banner */}
          <div className="flex items-center justify-between rounded-[6px] bg-[#133e63] px-3.5 py-2.5 text-white">
            <div>
              <p className="text-[11px] text-white/75">ยอดคำนวณตามสูตร</p>
              <p className="text-lg font-bold tabular-nums">{formatTHB(previewAmount, { decimals: previewAmount % 1 !== 0 ? 2 : 0 })}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-white/80">เปิดใช้งาน</span>
              <Switch
                checked={draft.enabled}
                onCheckedChange={(checked) => setDraft({ ...draft, enabled: checked })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-name">ชื่อรายการ</Label>
            <Input
              id="item-name"
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="เช่น ค่าเช่าคอนโด, DCA กองทุน, ทริปเชียงใหม่"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="item-group">หมวดหมู่</Label>
              <Select
                id="item-group"
                value={draft.group}
                onChange={(e) => {
                  const group = e.target.value as CategoryGroup;
                  setDraft({
                    ...draft,
                    group,
                    deductedAtSource: group === "source_deduction" ? true : draft.deductedAtSource,
                    scheduleKind: group === "trip_weekend" ? "trip" : draft.scheduleKind ?? "food",
                    scheduleIncludeWeekends: group === "trip_weekend" ? true : draft.scheduleIncludeWeekends,
                  });
                }}
              >
                {GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {CATEGORY_META[g].label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="item-account">บัญชีปลายทาง</Label>
              <Select
                id="item-account"
                value={draft.accountId ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, accountId: e.target.value || null })
                }
              >
                <option value="">ไม่ระบุบัญชี</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Formula Type */}
          <div className="space-y-1.5">
            <Label htmlFor="item-formula">สูตรคำนวณ</Label>
            <Select
              id="item-formula"
              value={draft.formulaType}
              onChange={(e) =>
                setDraft({ ...draft, formulaType: e.target.value as FormulaType })
              }
            >
              {FORMULAS.map((f) => (
                <option key={f} value={f}>
                  {FORMULA_META[f].label}
                </option>
              ))}
            </Select>
          </div>

          {/* Formula-specific fields */}
          {draft.formulaType === "fixed" && (
            <div className="space-y-1.5 rounded-[4px] border border-[#d2dbe3] bg-[#e9eef3] p-3">
              <Label htmlFor="fixed-amount">จำนวนเงินคงที่ (บาท)</Label>
              <Input
                id="fixed-amount"
                type="number"
                min={0}
                step="any"
                value={draft.fixedAmount}
                onChange={(e) =>
                  setDraft({ ...draft, fixedAmount: Number(e.target.value) || 0 })
                }
              />
            </div>
          )}

          {draft.formulaType === "daily" && (
            <div className="grid grid-cols-3 gap-2 rounded-[4px] border border-[#d2dbe3] bg-[#e9eef3] p-3">
              <div className="space-y-1">
                <Label htmlFor="daily-unit">ต่อวัน (฿)</Label>
                <Input
                  id="daily-unit"
                  type="number"
                  min={0}
                  step="any"
                  value={draft.dailyUnit}
                  onChange={(e) =>
                    setDraft({ ...draft, dailyUnit: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="daily-qty">จำนวนวัน</Label>
                <Input
                  id="daily-qty"
                  type="number"
                  min={0}
                  step="any"
                  value={draft.dailyQty}
                  onChange={(e) =>
                    setDraft({ ...draft, dailyQty: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="daily-extra">บวกเพิ่ม (฿)</Label>
                <Input
                  id="daily-extra"
                  type="number"
                  step="any"
                  value={draft.dailyExtra}
                  onChange={(e) =>
                    setDraft({ ...draft, dailyExtra: Number(e.target.value) || 0 })
                  }
                />
              </div>
            </div>
          )}

          {draft.formulaType === "schedule" && (
            <div className="space-y-3 rounded-[4px] border border-[#d2dbe3] bg-[#e9eef3] p-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="sched-kind">ประเภท</Label>
                  <Select
                    id="sched-kind"
                    value={draft.scheduleKind ?? "food"}
                    onChange={(e) => {
                      const k = e.target.value as ScheduleKind;
                      setDraft({
                        ...draft,
                        scheduleKind: k,
                        scheduleIncludeWeekends: k === "trip" ? true : draft.scheduleIncludeWeekends,
                      });
                    }}
                  >
                    <option value="food">ค่าอาหาร</option>
                    <option value="trip">ทริป / วันหยุด</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sched-rate">บาท / วัน</Label>
                  <Input
                    id="sched-rate"
                    type="number"
                    min={0}
                    step="any"
                    value={draft.scheduleRate}
                    onChange={(e) =>
                      setDraft({ ...draft, scheduleRate: Number(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sched-extra">เพิ่มพิเศษ (฿)</Label>
                  <Input
                    id="sched-extra"
                    type="number"
                    step="any"
                    value={draft.scheduleExtra}
                    onChange={(e) =>
                      setDraft({ ...draft, scheduleExtra: Number(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>

              {(draft.scheduleKind ?? "food") === "food" && (
                <label className="flex items-center justify-between text-xs text-[#3b5064]">
                  <span>นับรวมวันเสาร์-อาทิตย์ด้วย</span>
                  <Switch
                    checked={draft.scheduleIncludeWeekends}
                    onCheckedChange={(checked) =>
                      setDraft({ ...draft, scheduleIncludeWeekends: checked })
                    }
                  />
                </label>
              )}

              <ScheduleCalendar
                yearMonth={month.yearMonth}
                kind={draft.scheduleKind ?? "food"}
                rate={draft.scheduleRate}
                extra={draft.scheduleExtra}
                includeWeekends={draft.scheduleIncludeWeekends}
                ranges={draft.scheduleRanges}
                onChangeRanges={(ranges) => setDraft({ ...draft, scheduleRanges: ranges })}
                compact
              />
            </div>
          )}

          {(draft.formulaType === "pct_income" || draft.formulaType === "pct_remaining") && (
            <div className="space-y-1.5 rounded-[4px] border border-[#d2dbe3] bg-[#e9eef3] p-3">
              <Label htmlFor="pct-value">
                เปอร์เซ็นต์ (%) —{" "}
                {draft.formulaType === "pct_income" ? "คำนวณจากรายได้รวม" : "คำนวณจากยอดคงเหลือ"}
              </Label>
              <Input
                id="pct-value"
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={draft.pctValue}
                onChange={(e) =>
                  setDraft({ ...draft, pctValue: Number(e.target.value) || 0 })
                }
              />
            </div>
          )}

          {/* Source deduction flags */}
          <div className="space-y-2.5 rounded-[4px] border border-[#d2dbe3] bg-white p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#162433]">หัก ณ ที่จ่ายก่อนเงินเข้า</p>
                <p className="text-[11px] text-[#526477]">แยกออกจากยอดโอนจริง</p>
              </div>
              <Switch
                checked={draft.deductedAtSource || draft.isSso}
                onCheckedChange={(checked) =>
                  setDraft({ ...draft, deductedAtSource: checked })
                }
              />
            </div>
            <div className="flex items-center justify-between border-t border-[#e9eef3] pt-2">
              <div>
                <p className="text-xs font-medium text-[#162433]">รายการประกันสังคม (SSO)</p>
                <p className="text-[11px] text-[#526477]">จำกัดเพดาน {formatTHB(month.ssoCap)}/เดือน</p>
              </div>
              <Switch
                checked={draft.isSso}
                onCheckedChange={(checked) =>
                  setDraft({
                    ...draft,
                    isSso: checked,
                    deductedAtSource: checked ? true : draft.deductedAtSource,
                  })
                }
              />
            </div>
          </div>

          {/* Installment plan */}
          <div className="space-y-2.5 rounded-[4px] border border-[#d2dbe3] bg-white p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#162433]">แผนผ่อนชำระ (งวดที่ / ทั้งหมด)</p>
                <p className="text-[11px] text-[#526477]">ติดตามงวดและเดือนที่ครบกำหนด</p>
              </div>
              <Switch
                checked={hasInstallment}
                onCheckedChange={(checked) => {
                  setHasInstallment(checked);
                  if (checked && !draft.installment) {
                    setDraft({
                      ...draft,
                      installment: { currentTerm: 1, totalTerms: 10, merchant: "" },
                    });
                  }
                }}
              />
            </div>
            {hasInstallment && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="space-y-1">
                  <Label>งวดปัจจุบัน</Label>
                  <Input
                    type="number"
                    min={1}
                    value={draft.installment?.currentTerm ?? 1}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        installment: {
                          currentTerm: Math.max(1, Number(e.target.value) || 1),
                          totalTerms: draft.installment?.totalTerms ?? 10,
                          merchant: draft.installment?.merchant,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>จำนวนงวด</Label>
                  <Input
                    type="number"
                    min={1}
                    value={draft.installment?.totalTerms ?? 10}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        installment: {
                          currentTerm: draft.installment?.currentTerm ?? 1,
                          totalTerms: Math.max(1, Number(e.target.value) || 1),
                          merchant: draft.installment?.merchant,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>ร้านค้า</Label>
                  <Input
                    value={draft.installment?.merchant ?? ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        installment: {
                          currentTerm: draft.installment?.currentTerm ?? 1,
                          totalTerms: draft.installment?.totalTerms ?? 10,
                          merchant: e.target.value,
                        },
                      })
                    }
                    placeholder="เช่น Apple"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-note">หมายเหตุ</Label>
            <Textarea
              id="item-note"
              value={draft.note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              placeholder="รายละเอียดเพิ่มเติม..."
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#d2dbe3]">
            {existingItem ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={saving}
              >
                <Trash2 className="h-3.5 w-3.5" />
                ลบรายการ
              </Button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                ยกเลิก
              </Button>
              <Button type="submit" disabled={saving || !draft.name.trim()}>
                {saving ? "กำลังบันทึก..." : "บันทึก"}
              </Button>
            </div>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
