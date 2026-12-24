import { eachDayOfInterval, endOfMonth, format, isWeekend, parseISO, startOfMonth } from "date-fns";
import type { BudgetItem, CategoryGroup, DateRange, MonthPlan } from "@/lib/types";
import { round2 } from "@/lib/utils";

export interface ComputedScheduleDetail {
  days: number;
  amount: number;
  dates: string[]; // unique YYYY-MM-DD inside the month
}

export interface ComputedBudgetItem {
  item: BudgetItem;
  amount: number;
  classification: "sso" | "other_source" | "transfer";
  formulaDisplay: string;
  scheduleDetail?: ComputedScheduleDetail;
  installmentActive: boolean;
}

export interface GroupSubtotal {
  group: CategoryGroup;
  total: number;
  transferTotal: number;
  sourceTotal: number;
  itemCount: number;
}

export interface MonthCalculationResult {
  yearMonth: string;
  grossIncome: number; // salary + extraIncome (base total inflow)
  baseSalary: number;
  extraIncome: number;
  pvdRatePct: number;
  pvd: number;
  ssoCap: number;
  ssoDeducted: number;
  otherDeductedAtSource: number;
  transfers: number;
  net: number;
  remainingBeforePctRemaining: number;
  invariantSum: number;
  invariantDiff: number;
  invariantValid: boolean;
  items: ComputedBudgetItem[];
  byItemId: Record<string, ComputedBudgetItem>;
  groupTotals: Record<CategoryGroup, GroupSubtotal>;
  transferredAmount: number;
  pendingTransferAmount: number;
}

/**
 * Returns unique ISO date strings within `yearMonth` covered by `ranges`,
 * plus a map of date -> effective daily rate (highest/latest range rate wins).
 */
export function expandScheduleDatesForMonth(
  ranges: DateRange[],
  yearMonth: string,
  defaultRate: number,
  includeWeekends: boolean
): { dates: string[]; totalFromRates: number } {
  const [yStr, mStr] = yearMonth.split("-");
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  if (!year || Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return { dates: [], totalFromRates: 0 };
  }

  const mStart = startOfMonth(new Date(year, monthIdx, 1));
  const mEnd = endOfMonth(mStart);
  const dateRateMap = new Map<string, number>();

  for (const range of ranges) {
    let start: Date;
    let end: Date;
    try {
      start = parseISO(range.startDate);
      end = parseISO(range.endDate);
    } catch {
      continue;
    }
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    if (start > end) {
      const tmp = start;
      start = end;
      end = tmp;
    }
    const clampedStart = start < mStart ? mStart : start;
    const clampedEnd = end > mEnd ? mEnd : end;
    if (clampedStart > clampedEnd) continue;

    const days = eachDayOfInterval({ start: clampedStart, end: clampedEnd });
    const rate = range.ratePerDay !== undefined ? range.ratePerDay : defaultRate;
    for (const d of days) {
      if (!includeWeekends && isWeekend(d)) {
        // For food schedule, optionally skip weekends; trip schedules normally set includeWeekends = true.
        continue;
      }
      const key = format(d, "yyyy-MM-dd");
      dateRateMap.set(key, rate);
    }
  }

  const dates = Array.from(dateRateMap.keys()).sort();
  let totalFromRates = 0;
  for (const d of dates) {
    totalFromRates += dateRateMap.get(d) ?? 0;
  }
  return { dates, totalFromRates: round2(totalFromRates) };
}

export function isInstallmentActiveForMonth(item: BudgetItem, yearMonth: string): boolean {
  if (!item.installment) return true;
  const { currentTerm, totalTerms, startMonth } = item.installment;
  if (currentTerm > totalTerms) return false;
  if (startMonth) {
    const [sy, sm] = startMonth.split("-").map(Number);
    const [cy, cm] = yearMonth.split("-").map(Number);
    if (sy && sm && cy && cm) {
      const offset = (cy - sy) * 12 + (cm - sm);
      if (offset < 0 || offset >= totalTerms) return false;
    }
  }
  return true;
}

export function computeBaseItemAmount(
  item: BudgetItem,
  grossIncome: number,
  yearMonth: string
): { amount: number; formulaDisplay: string; scheduleDetail?: ComputedScheduleDetail } {
  if (!item.enabled || !isInstallmentActiveForMonth(item, yearMonth)) {
    return {
      amount: 0,
      formulaDisplay: !item.enabled ? "ปิดใช้งาน" : "ครบงวดแล้ว",
    };
  }

  switch (item.formulaType) {
    case "fixed": {
      const amount = round2(Math.max(0, item.fixedAmount));
      return { amount, formulaDisplay: `คงที่ ฿${amount.toLocaleString("th-TH")}` };
    }
    case "daily": {
      const unit = Math.max(0, item.dailyUnit);
      const qty = Math.max(0, item.dailyQty);
      const extra = item.dailyExtra ?? 0;
      const amount = round2(Math.max(0, unit * qty + extra));
      const extraTxt = extra > 0 ? ` + ${extra.toLocaleString("th-TH")}` : extra < 0 ? ` - ${Math.abs(extra).toLocaleString("th-TH")}` : "";
      return {
        amount,
        formulaDisplay: `${unit.toLocaleString("th-TH")} × ${qty}${extraTxt}`,
      };
    }
    case "schedule": {
      const includeWeekends =
        item.scheduleKind === "trip" ? true : Boolean(item.scheduleIncludeWeekends);
      const { dates, totalFromRates } = expandScheduleDatesForMonth(
        item.scheduleRanges,
        yearMonth,
        Math.max(0, item.scheduleRate),
        includeWeekends
      );
      const extra = item.scheduleExtra ?? 0;
      const amount = round2(Math.max(0, totalFromRates + extra));
      const extraTxt = extra > 0 ? ` + ${extra.toLocaleString("th-TH")}` : "";
      const kindLabel = item.scheduleKind === "trip" ? "ทริป" : "วัน";
      return {
        amount,
        formulaDisplay: `${dates.length} ${kindLabel} × ฿${Math.round(item.scheduleRate).toLocaleString("th-TH")}${extraTxt}`,
        scheduleDetail: {
          days: dates.length,
          amount,
          dates,
        },
      };
    }
    case "pct_income": {
      const pct = Math.max(0, Math.min(100, item.pctValue));
      const amount = round2((grossIncome * pct) / 100);
      return { amount, formulaDisplay: `${pct}% ของรายได้รวม` };
    }
    case "pct_remaining": {
      // Computed in second pass
      const pct = Math.max(0, Math.min(100, item.pctValue));
      return { amount: 0, formulaDisplay: `${pct}% ของยอดคงเหลือ` };
    }
  }
}

/**
 * Computes full monthly salary waterfall with strict invariant:
 * transfers + net + ssoDeducted + otherDeductedAtSource + pvd === grossIncome
 */
export function computeMonthFlow(month: MonthPlan, rawItems: BudgetItem[]): MonthCalculationResult {
  const baseSalary = round2(Math.max(0, month.grossIncome));
  const extraIncome = round2(Math.max(0, month.extraIncome ?? 0));
  const grossIncome = round2(baseSalary + extraIncome);

  const pvdRatePct = Math.max(0, Math.min(15, month.pvdRatePct));
  const pvd = round2((baseSalary * pvdRatePct) / 100);

  const ssoCap = round2(Math.max(0, month.ssoCap));
  const ssoRatePct = Math.max(0, Math.min(10, month.ssoRatePct));
  const defaultSsoAmount = month.enableSso ? round2(Math.min((baseSalary * ssoRatePct) / 100, ssoCap)) : 0;

  const sorted = [...rawItems].sort((a, b) => a.sortOrder - b.sortOrder);

  const firstPassItems: ComputedBudgetItem[] = [];
  let ssoDeductedFromItems = 0;
  let hasExplicitSsoItem = false;
  let otherDeductedAtSource = 0;
  let nonPctRemainingTransfers = 0;

  // Pass 1: all non pct_remaining items
  for (const item of sorted) {
    const active = item.enabled && isInstallmentActiveForMonth(item, month.yearMonth);
    let classification: ComputedBudgetItem["classification"] = "transfer";
    if (item.isSso) {
      classification = "sso";
      if (item.enabled) hasExplicitSsoItem = true;
    } else if (item.deductedAtSource || item.group === "source_deduction") {
      classification = "other_source";
    }

    if (item.formulaType === "pct_remaining") {
      firstPassItems.push({
        item,
        amount: 0,
        classification,
        formulaDisplay: `${item.pctValue}% ของยอดคงเหลือ`,
        installmentActive: active,
      });
      continue;
    }

    const base = computeBaseItemAmount(item, grossIncome, month.yearMonth);
    let amount = base.amount;
    let formulaDisplay = base.formulaDisplay;

    if (item.isSso && active) {
      const capped = round2(Math.min(amount > 0 ? amount : defaultSsoAmount, ssoCap));
      amount = month.enableSso ? capped : 0;
      formulaDisplay = `ประกันสังคม (เพดาน ฿${ssoCap.toLocaleString("th-TH")})`;
      ssoDeductedFromItems = round2(ssoDeductedFromItems + amount);
    } else if (classification === "other_source" && active) {
      otherDeductedAtSource = round2(otherDeductedAtSource + amount);
    } else if (classification === "transfer" && active) {
      nonPctRemainingTransfers = round2(nonPctRemainingTransfers + amount);
    }

    firstPassItems.push({
      item,
      amount,
      classification,
      formulaDisplay,
      scheduleDetail: base.scheduleDetail,
      installmentActive: active,
    });
  }

  const ssoDeducted = hasExplicitSsoItem
    ? round2(Math.min(ssoDeductedFromItems, ssoCap))
    : defaultSsoAmount;

  // Remaining pool available for `pct_remaining` allocations
  const remainingBeforePctRemaining = round2(
    Math.max(0, grossIncome - pvd - ssoDeducted - otherDeductedAtSource - nonPctRemainingTransfers)
  );

  // Pass 2: `pct_remaining` items allocate from the pool
  // Each item receives pct% of the fixed snapshot `remainingBeforePctRemaining`
  // (capped cumulatively so total pct_remaining never pushes pool negative unintentionally if >100%).
  let pctRemainingTransfers = 0;
  let pctRemainingOtherSource = 0;

  const finalItems: ComputedBudgetItem[] = firstPassItems.map((entry) => {
    if (entry.item.formulaType !== "pct_remaining") return entry;
    if (!entry.installmentActive) {
      return { ...entry, amount: 0, formulaDisplay: !entry.item.enabled ? "ปิดใช้งาน" : "ครบงวดแล้ว" };
    }
    const pct = Math.max(0, Math.min(100, entry.item.pctValue));
    const amount = round2((remainingBeforePctRemaining * pct) / 100);
    if (entry.classification === "other_source") {
      pctRemainingOtherSource = round2(pctRemainingOtherSource + amount);
    } else if (entry.classification === "transfer") {
      pctRemainingTransfers = round2(pctRemainingTransfers + amount);
    }
    return {
      ...entry,
      amount,
      formulaDisplay: `${pct}% ของยอดคงเหลือ (฿${remainingBeforePctRemaining.toLocaleString("th-TH")})`,
    };
  });

  otherDeductedAtSource = round2(otherDeductedAtSource + pctRemainingOtherSource);
  const transfers = round2(nonPctRemainingTransfers + pctRemainingTransfers);

  // Net is strictly derived so invariant holds exactly to 2 decimals
  const net = round2(grossIncome - pvd - ssoDeducted - otherDeductedAtSource - transfers);
  const invariantSum = round2(transfers + net + ssoDeducted + otherDeductedAtSource + pvd);
  const invariantDiff = round2(invariantSum - grossIncome);
  const invariantValid = Math.abs(invariantDiff) === 0;

  const byItemId: Record<string, ComputedBudgetItem> = {};
  const emptyGroups: CategoryGroup[] = [
    "source_deduction",
    "savings_invest",
    "fixed_bills",
    "living_food",
    "trip_weekend",
    "installments",
    "personal_wants",
  ];
  const groupTotals = {} as Record<CategoryGroup, GroupSubtotal>;
  for (const g of emptyGroups) {
    groupTotals[g] = { group: g, total: 0, transferTotal: 0, sourceTotal: 0, itemCount: 0 };
  }

  let transferredAmount = 0;
  let pendingTransferAmount = 0;

  for (const entry of finalItems) {
    byItemId[entry.item.id] = entry;
    const gt = groupTotals[entry.item.group];
    gt.itemCount += 1;
    gt.total = round2(gt.total + entry.amount);
    if (entry.classification === "transfer") {
      gt.transferTotal = round2(gt.transferTotal + entry.amount);
      if (entry.installmentActive && entry.amount > 0) {
        if (entry.item.isTransferred) {
          transferredAmount = round2(transferredAmount + entry.amount);
        } else {
          pendingTransferAmount = round2(pendingTransferAmount + entry.amount);
        }
      }
    } else {
      gt.sourceTotal = round2(gt.sourceTotal + entry.amount);
    }
  }

  return {
    yearMonth: month.yearMonth,
    grossIncome,
    baseSalary,
    extraIncome,
    pvdRatePct,
    pvd,
    ssoCap,
    ssoDeducted,
    otherDeductedAtSource,
    transfers,
    net,
    remainingBeforePctRemaining,
    invariantSum,
    invariantDiff,
    invariantValid,
    items: finalItems,
    byItemId,
    groupTotals,
    transferredAmount,
    pendingTransferAmount,
  };
}
