import { describe, expect, it } from "vitest";
import { computeMonthFlow, expandScheduleDatesForMonth, isInstallmentActiveForMonth } from "@/lib/engine";
import type { BudgetItem, MonthPlan } from "@/lib/types";

function makeMonth(overrides: Partial<MonthPlan> = {}): MonthPlan {
  return {
    id: "month-1",
    yearMonth: "2026-06",
    grossIncome: 65000,
    extraIncome: 0,
    pvdRatePct: 5,
    ssoRatePct: 5,
    ssoCap: 750,
    enableSso: true,
    note: "",
    ...overrides,
  };
}

function makeItem(overrides: Partial<BudgetItem> = {}): BudgetItem {
  return {
    id: "item-1",
    monthId: "month-1",
    name: "Item",
    group: "fixed_bills",
    formulaType: "fixed",
    accountId: "acc-1",
    enabled: true,
    sortOrder: 0,
    isSso: false,
    deductedAtSource: false,
    fixedAmount: 0,
    dailyUnit: 0,
    dailyQty: 0,
    dailyExtra: 0,
    scheduleRate: 0,
    scheduleExtra: 0,
    scheduleRanges: [],
    scheduleIncludeWeekends: false,
    pctValue: 0,
    isTransferred: false,
    transferredAt: null,
    note: "",
    ...overrides,
  };
}

describe("SalaryFlow formula engine", () => {
  it("computes fixed items and keeps strict invariant", () => {
    const month = makeMonth({ grossIncome: 60000, pvdRatePct: 5, ssoCap: 750 });
    const items: BudgetItem[] = [
      makeItem({ id: "1", name: "Rent", formulaType: "fixed", fixedAmount: 12000 }),
      makeItem({ id: "2", name: "Internet", formulaType: "fixed", fixedAmount: 699 }),
    ];

    const res = computeMonthFlow(month, items);
    expect(res.pvd).toBe(3000);
    expect(res.ssoDeducted).toBe(750);
    expect(res.otherDeductedAtSource).toBe(0);
    expect(res.transfers).toBe(12699);
    expect(res.net).toBe(60000 - 3000 - 750 - 12699);
    expect(res.transfers + res.net + res.ssoDeducted + res.otherDeductedAtSource + res.pvd).toBe(
      res.grossIncome
    );
    expect(res.invariantValid).toBe(true);
  });

  it("computes daily formula (unit * qty + extra)", () => {
    const month = makeMonth({ grossIncome: 50000 });
    const items: BudgetItem[] = [
      makeItem({
        id: "daily-1",
        name: "Coffee & Lunch",
        group: "living_food",
        formulaType: "daily",
        dailyUnit: 250,
        dailyQty: 22,
        dailyExtra: 350,
      }),
    ];

    const res = computeMonthFlow(month, items);
    expect(res.byItemId["daily-1"]?.amount).toBe(250 * 22 + 350);
    expect(res.invariantValid).toBe(true);
  });

  it("computes schedule formula for food (weekdays only) and trip (includes weekends)", () => {
    // June 2026: 2026-06-01 is Monday, 2026-06-07 is Sunday -> 5 weekdays, 7 total days
    const foodExp = expandScheduleDatesForMonth(
      [{ id: "r1", startDate: "2026-06-01", endDate: "2026-06-07" }],
      "2026-06",
      300,
      false
    );
    expect(foodExp.dates.length).toBe(5);
    expect(foodExp.totalFromRates).toBe(1500);

    const tripExp = expandScheduleDatesForMonth(
      [{ id: "r2", startDate: "2026-06-05", endDate: "2026-06-07", label: "Khao Yai" }],
      "2026-06",
      1500,
      true
    );
    expect(tripExp.dates.length).toBe(3);
    expect(tripExp.totalFromRates).toBe(4500);

    const month = makeMonth({ grossIncome: 65000 });
    const items: BudgetItem[] = [
      makeItem({
        id: "sched-food",
        name: "Weekday Food",
        group: "living_food",
        formulaType: "schedule",
        scheduleKind: "food",
        scheduleRate: 300,
        scheduleExtra: 200,
        scheduleIncludeWeekends: false,
        scheduleRanges: [{ id: "r1", startDate: "2026-06-01", endDate: "2026-06-07" }],
      }),
      makeItem({
        id: "sched-trip",
        name: "Weekend Trip",
        group: "trip_weekend",
        formulaType: "schedule",
        scheduleKind: "trip",
        scheduleRate: 1500,
        scheduleExtra: 1000,
        scheduleIncludeWeekends: true,
        scheduleRanges: [{ id: "r2", startDate: "2026-06-05", endDate: "2026-06-07" }],
      }),
    ];

    const res = computeMonthFlow(month, items);
    expect(res.byItemId["sched-food"]?.amount).toBe(1700);
    expect(res.byItemId["sched-food"]?.scheduleDetail?.days).toBe(5);
    expect(res.byItemId["sched-trip"]?.amount).toBe(5500);
    expect(res.byItemId["sched-trip"]?.scheduleDetail?.days).toBe(3);
    expect(res.invariantValid).toBe(true);
  });

  it("handles overlapping schedule date ranges without double counting days", () => {
    const exp = expandScheduleDatesForMonth(
      [
        { id: "r1", startDate: "2026-06-01", endDate: "2026-06-05" },
        { id: "r2", startDate: "2026-06-04", endDate: "2026-06-05", ratePerDay: 500 },
      ],
      "2026-06",
      200,
      true
    );
    expect(exp.dates).toEqual([
      "2026-06-01",
      "2026-06-02",
      "2026-06-03",
      "2026-06-04",
      "2026-06-05",
    ]);
    // 3 days at 200 + 2 days at 500 = 1600
    expect(exp.totalFromRates).toBe(1600);
  });

  it("computes pct_income and pct_remaining accurately in two passes", () => {
    const month = makeMonth({ grossIncome: 100000, pvdRatePct: 5, ssoCap: 750 });
    const items: BudgetItem[] = [
      makeItem({
        id: "pct-inc",
        name: "Invest 15%",
        group: "savings_invest",
        formulaType: "pct_income",
        pctValue: 15,
      }),
      makeItem({
        id: "fix-rent",
        name: "Rent",
        group: "fixed_bills",
        formulaType: "fixed",
        fixedAmount: 20000,
      }),
      makeItem({
        id: "pct-rem",
        name: "Fun Buffer 20%",
        group: "personal_wants",
        formulaType: "pct_remaining",
        pctValue: 20,
      }),
    ];

    const res = computeMonthFlow(month, items);
    // pvd=5000, sso=750, pct_inc=15000, rent=20000
    const expectedRemaining = 100000 - 5000 - 750 - 15000 - 20000; // 59250
    expect(res.remainingBeforePctRemaining).toBe(expectedRemaining);
    expect(res.byItemId["pct-rem"]?.amount).toBe(expectedRemaining * 0.2);
    expect(res.net).toBe(expectedRemaining * 0.8);
    expect(res.invariantValid).toBe(true);
  });

  it("enforces SSO cap separately from other deductedAtSource items", () => {
    const month = makeMonth({ grossIncome: 120000, pvdRatePct: 10, ssoRatePct: 5, ssoCap: 750 });
    const items: BudgetItem[] = [
      makeItem({
        id: "sso",
        name: "ประกันสังคม",
        group: "source_deduction",
        formulaType: "fixed",
        isSso: true,
        deductedAtSource: true,
        fixedAmount: 6000, // should be capped to 750
      }),
      makeItem({
        id: "tax",
        name: "ภาษีหัก ณ ที่จ่าย",
        group: "source_deduction",
        formulaType: "fixed",
        isSso: false,
        deductedAtSource: true,
        fixedAmount: 9500,
      }),
      makeItem({
        id: "ins",
        name: "Group Health Co-pay",
        group: "fixed_bills",
        formulaType: "fixed",
        deductedAtSource: true,
        fixedAmount: 450,
      }),
    ];

    const res = computeMonthFlow(month, items);
    expect(res.pvd).toBe(12000);
    expect(res.ssoDeducted).toBe(750);
    expect(res.otherDeductedAtSource).toBe(9950);
    expect(res.transfers).toBe(0);
    expect(res.net).toBe(120000 - 12000 - 750 - 9950);
    expect(res.invariantValid).toBe(true);
  });

  it("respects configurable pvdRatePct and extraIncome while keeping invariant", () => {
    const month = makeMonth({
      grossIncome: 55000,
      extraIncome: 10000,
      pvdRatePct: 8,
      ssoCap: 750,
    });
    const res = computeMonthFlow(month, []);
    // PVD applies to baseSalary (55000 * 8% = 4400)
    expect(res.pvd).toBe(4400);
    expect(res.grossIncome).toBe(65000);
    expect(res.ssoDeducted).toBe(750);
    expect(res.transfers + res.net + res.ssoDeducted + res.otherDeductedAtSource + res.pvd).toBe(
      65000
    );
    expect(res.invariantValid).toBe(true);
  });

  it("handles installment active/completed states across months", () => {
    const activeItem = makeItem({
      id: "inst-1",
      name: "Laptop 0% 10 เดือน",
      group: "installments",
      formulaType: "fixed",
      fixedAmount: 3500,
      installment: { currentTerm: 4, totalTerms: 10, startMonth: "2026-03" },
    });

    expect(isInstallmentActiveForMonth(activeItem, "2026-02")).toBe(false);
    expect(isInstallmentActiveForMonth(activeItem, "2026-03")).toBe(true);
    expect(isInstallmentActiveForMonth(activeItem, "2026-12")).toBe(true);
    expect(isInstallmentActiveForMonth(activeItem, "2027-01")).toBe(false);

    const monthBefore = makeMonth({ yearMonth: "2026-02" });
    const resBefore = computeMonthFlow(monthBefore, [activeItem]);
    expect(resBefore.byItemId["inst-1"]?.amount).toBe(0);
    expect(resBefore.byItemId["inst-1"]?.installmentActive).toBe(false);
    expect(resBefore.invariantValid).toBe(true);
  });

  it("maintains exact invariant under fractional rounding edge cases", () => {
    const month = makeMonth({ grossIncome: 63333.33, pvdRatePct: 3.5, ssoCap: 750 });
    const items: BudgetItem[] = [
      makeItem({ id: "p1", formulaType: "pct_income", pctValue: 11.11 }),
      makeItem({ id: "p2", formulaType: "pct_income", pctValue: 7.77 }),
      makeItem({ id: "p3", formulaType: "pct_remaining", pctValue: 33.33 }),
      makeItem({ id: "d1", formulaType: "daily", dailyUnit: 133.33, dailyQty: 17, dailyExtra: 0.01 }),
    ];
    const res = computeMonthFlow(month, items);
    expect(res.invariantDiff).toBe(0);
    expect(res.invariantValid).toBe(true);
    expect(
      Number((res.transfers + res.net + res.ssoDeducted + res.otherDeductedAtSource + res.pvd).toFixed(2))
    ).toBe(res.grossIncome);
  });
});
