import type { Account, BudgetItem, MonthPlan, SalaryFlowState, Transaction } from "@/lib/types";
import { generateUUID } from "@/lib/utils";

/**
 * Generates a realistic 12-month Thai salary planning seed dataset (2026-01 .. 2026-12)
 * using crypto.randomUUID() for every entity ID so migrating to Postgres requires zero remapping.
 */
export function createSeedState(): SalaryFlowState {
  const accSalaryId = generateUUID();
  const accSavingsId = generateUUID();
  const accInvestId = generateUUID();
  const accExpenseId = generateUUID();
  const accCreditId = generateUUID();
  const accWalletId = generateUUID();

  const accounts: Account[] = [
    {
      id: accSalaryId,
      name: "KBank เงินเดือน",
      bank: "KBANK",
      accountNumber: "084-2-48120-9",
      type: "salary",
      color: "#133e63",
      note: "บัญชีรับเงินเดือนหลัก",
      isDefaultTransfer: false,
      sortOrder: 0,
    },
    {
      id: accSavingsId,
      name: "Kept ออมสำรองฉุกเฉิน",
      bank: "Krungsri Kept",
      accountNumber: "619-1-90452-3",
      type: "savings",
      color: "#1b7fb3",
      note: "ดอกเบี้ยสูง เป้าหมาย 6 เดือน",
      isDefaultTransfer: true,
      sortOrder: 1,
    },
    {
      id: accInvestId,
      name: "Dime! / SCB Invest",
      bank: "SCB / Dime!",
      accountNumber: "408-7-33108-1",
      type: "investment",
      color: "#1c72a3",
      note: "DCA กองทุนดัชนี & หุ้นต่างประเทศ",
      isDefaultTransfer: true,
      sortOrder: 2,
    },
    {
      id: accExpenseId,
      name: "MAKE by KBank ค่าใช้จ่าย",
      bank: "KBANK MAKE",
      accountNumber: "089-8-11294-6",
      type: "expense",
      color: "#4a647c",
      note: "บิลคงที่ ค่าเช่า ค่าน้ำไฟ เน็ต",
      isDefaultTransfer: true,
      sortOrder: 3,
    },
    {
      id: accCreditId,
      name: "KTC / First Choice",
      bank: "KTC",
      accountNumber: "•••• 4821",
      type: "credit",
      color: "#b55d78",
      note: "รายการผ่อน 0% และค่าทริป",
      isDefaultTransfer: true,
      sortOrder: 4,
    },
    {
      id: accWalletId,
      name: "TrueMoney / PromptPay",
      bank: "Wallet",
      accountNumber: "089-xxx-7712",
      type: "wallet",
      color: "#583c59",
      note: "ค่าอาหารประจำวัน & เดินทาง",
      isDefaultTransfer: true,
      sortOrder: 5,
    },
  ];

  const months: MonthPlan[] = [];
  const budgetItems: BudgetItem[] = [];
  const transactions: Transaction[] = [];

  const tripByMonth: Record<string, { label: string; start: string; end: string; rate: number; extra: number }> = {
    "2026-02": { label: "เขาใหญ่", start: "2026-02-14", end: "2026-02-15", rate: 1600, extra: 1200 },
    "2026-04": { label: "สงกรานต์หัวหิน", start: "2026-04-12", end: "2026-04-15", rate: 1800, extra: 1800 },
    "2026-07": { label: "เชียงใหม่", start: "2026-07-17", end: "2026-07-19", rate: 1700, extra: 2200 },
    "2026-10": { label: "ภูเก็ต", start: "2026-10-23", end: "2026-10-25", rate: 2000, extra: 2800 },
    "2026-12": { label: "ทริปส่งท้ายปี", start: "2026-12-26", end: "2026-12-29", rate: 1900, extra: 2500 },
  };

  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, "0");
    const yearMonth = `2026-${mm}`;
    const monthId = generateUUID();

    // Realistic salary bump in July + year-end bonus in December
    const grossIncome = m >= 7 ? 72000 : 68000;
    const extraIncome = m === 12 ? 45000 : m === 6 ? 8000 : 0;
    const pvdRatePct = m >= 7 ? 6 : 5;

    months.push({
      id: monthId,
      yearMonth,
      grossIncome,
      extraIncome,
      pvdRatePct,
      ssoRatePct: 5,
      ssoCap: 750,
      enableSso: true,
      note:
        m === 12
          ? "โบนัสปลายปี + ทริปส่งท้ายปี"
          : m === 7
            ? "ปรับฐานเงินเดือน + เพิ่ม PVD เป็น 6%"
            : m === 6
              ? "รายรับเสริมโปรเจกต์กลางปี"
              : "",
    });

    const isPastOrCurrent = m <= 11;

    // 1. Source deductions
    budgetItems.push(
      {
        id: generateUUID(),
        monthId,
        name: "ประกันสังคม (SSO)",
        group: "source_deduction",
        formulaType: "fixed",
        accountId: accSalaryId,
        enabled: true,
        sortOrder: 10,
        isSso: true,
        deductedAtSource: true,
        fixedAmount: 750,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        isTransferred: true,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T09:00:00Z` : null,
        note: "หักอัตโนมัติเพดาน 750 บาท/เดือน",
      },
      {
        id: generateUUID(),
        monthId,
        name: "ภาษีหัก ณ ที่จ่าย (ภ.ง.ด.1)",
        group: "source_deduction",
        formulaType: "fixed",
        accountId: accSalaryId,
        enabled: true,
        sortOrder: 20,
        isSso: false,
        deductedAtSource: true,
        fixedAmount: m >= 7 ? 2450 : 2100,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        isTransferred: true,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T09:00:00Z` : null,
        note: "หักก่อนเงินเข้าบัญชี",
      }
    );

    // 2. Savings & Investments
    const dcaItemId = generateUUID();
    budgetItems.push(
      {
        id: generateUUID(),
        monthId,
        name: "ออมฉุกเฉิน (Emergency Fund)",
        group: "savings_invest",
        formulaType: "pct_income",
        accountId: accSavingsId,
        enabled: true,
        sortOrder: 30,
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
        pctValue: 10,
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T10:15:00Z` : null,
        note: "โอนทันทีหลังเงินเดือนออก",
      },
      {
        id: dcaItemId,
        monthId,
        name: "DCA กองทุนดัชนีโลก & RMF",
        group: "savings_invest",
        formulaType: "fixed",
        accountId: accInvestId,
        enabled: true,
        sortOrder: 40,
        isSso: false,
        deductedAtSource: false,
        fixedAmount: m >= 7 ? 9500 : 8000,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T10:30:00Z` : null,
        note: "ตัดอัตโนมัติวันที่ 1 ของเดือนถัดไป",
      }
    );

    // 3. Fixed Bills
    const rentItemId = generateUUID();
    budgetItems.push(
      {
        id: rentItemId,
        monthId,
        name: "ค่าเช่าคอนโด",
        group: "fixed_bills",
        formulaType: "fixed",
        accountId: accExpenseId,
        enabled: true,
        sortOrder: 50,
        isSso: false,
        deductedAtSource: false,
        fixedAmount: 13500,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T11:00:00Z` : null,
        note: "รวมค่าส่วนกลางแล้ว",
      },
      {
        id: generateUUID(),
        monthId,
        name: "ค่าน้ำ + ค่าไฟ + เน็ตบ้าน",
        group: "fixed_bills",
        formulaType: "fixed",
        accountId: accExpenseId,
        enabled: true,
        sortOrder: 60,
        isSso: false,
        deductedAtSource: false,
        fixedAmount: m === 4 || m === 5 ? 2450 : 1950,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T11:05:00Z` : null,
        note: m === 4 || m === 5 ? "ฤดูร้อนค่าไฟสูงขึ้น" : "เฉลี่ยรายเดือน",
      },
      {
        id: generateUUID(),
        monthId,
        name: "มือถือ & Cloud / Subscriptions",
        group: "fixed_bills",
        formulaType: "fixed",
        accountId: accCreditId,
        enabled: true,
        sortOrder: 70,
        isSso: false,
        deductedAtSource: false,
        fixedAmount: 1190,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T11:10:00Z` : null,
        note: "AIS + iCloud + Spotify + AI",
      }
    );

    // 4. Living & Food (Schedule + Daily)
    const foodItemId = generateUUID();
    budgetItems.push(
      {
        id: foodItemId,
        monthId,
        name: "ค่าอาหารวันทำงาน (ปฏิทิน)",
        group: "living_food",
        formulaType: "schedule",
        accountId: accWalletId,
        enabled: true,
        sortOrder: 80,
        isSso: false,
        deductedAtSource: false,
        fixedAmount: 0,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleKind: "food",
        scheduleRate: 280,
        scheduleExtra: 600,
        scheduleIncludeWeekends: false,
        scheduleRanges: [
          {
            id: generateUUID(),
            startDate: `${yearMonth}-01`,
            endDate: `${yearMonth}-28`,
            label: "วันทำงานในเดือน",
          },
        ],
        pctValue: 0,
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T11:20:00Z` : null,
        note: "วันละ 280 บาท (ไม่รวมเสาร์-อาทิตย์) + ค่ากาแฟ 600",
      },
      {
        id: generateUUID(),
        monthId,
        name: "ค่าเดินทาง BTS / MRT",
        group: "living_food",
        formulaType: "daily",
        accountId: accWalletId,
        enabled: true,
        sortOrder: 90,
        isSso: false,
        deductedAtSource: false,
        fixedAmount: 0,
        dailyUnit: 96,
        dailyQty: 20,
        dailyExtra: 250,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T11:25:00Z` : null,
        note: "ไป-กลับ 96 บาท × 20 วัน + Grab สำรอง 250",
      }
    );

    // 5. Trip / Weekend
    const trip = tripByMonth[yearMonth];
    budgetItems.push({
      id: generateUUID(),
      monthId,
      name: trip ? `ทริป${trip.label}` : "ทริป / เที่ยวเสาร์-อาทิตย์",
      group: "trip_weekend",
      formulaType: "schedule",
      accountId: accCreditId,
      enabled: Boolean(trip),
      sortOrder: 100,
      isSso: false,
      deductedAtSource: false,
      fixedAmount: 0,
      dailyUnit: 0,
      dailyQty: 0,
      dailyExtra: 0,
      scheduleKind: "trip",
      scheduleRate: trip ? trip.rate : 1500,
      scheduleExtra: trip ? trip.extra : 0,
      scheduleIncludeWeekends: true,
      scheduleRanges: trip
        ? [
            {
              id: generateUUID(),
              startDate: trip.start,
              endDate: trip.end,
              label: trip.label,
            },
          ]
        : [],
      pctValue: 0,
      isTransferred: trip ? isPastOrCurrent : false,
      transferredAt: trip && isPastOrCurrent ? `${yearMonth}-28T11:30:00Z` : null,
      note: trip ? `จองที่พักและเดินทาง ${trip.label}` : "ยังไม่มีแพลนทริปเดือนนี้",
    });

    // 6. Installments (roll off naturally across the year)
    if (m <= 8) {
      budgetItems.push({
        id: generateUUID(),
        monthId,
        name: "MacBook Pro (0% 10 เดือน)",
        group: "installments",
        formulaType: "fixed",
        accountId: accCreditId,
        enabled: true,
        sortOrder: 110,
        isSso: false,
        deductedAtSource: false,
        fixedAmount: 4200,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        installment: {
          currentTerm: m + 2,
          totalTerms: 10,
          merchant: "Apple Store TH",
        },
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T11:40:00Z` : null,
        note: "ครบงวดเดือนสิงหาคม 2026",
      });
    }
    if (m >= 4 && m <= 12) {
      budgetItems.push({
        id: generateUUID(),
        monthId,
        name: "คอร์สออกกำลังกาย / พิลาทิส",
        group: "installments",
        formulaType: "fixed",
        accountId: accCreditId,
        enabled: true,
        sortOrder: 120,
        isSso: false,
        deductedAtSource: false,
        fixedAmount: 1850,
        dailyUnit: 0,
        dailyQty: 0,
        dailyExtra: 0,
        scheduleRate: 0,
        scheduleExtra: 0,
        scheduleRanges: [],
        scheduleIncludeWeekends: false,
        pctValue: 0,
        installment: {
          currentTerm: m - 3,
          totalTerms: 12,
          merchant: "Studio Flow",
        },
        isTransferred: isPastOrCurrent,
        transferredAt: isPastOrCurrent ? `${yearMonth}-28T11:45:00Z` : null,
        note: "ผ่อน 0% 12 เดือน เริ่ม เม.ย. 2026",
      });
    }

    // 7. Personal / Wants (% of remaining)
    budgetItems.push({
      id: generateUUID(),
      monthId,
      name: "งบช้อปปิ้ง / ให้รางวัลตัวเอง",
      group: "personal_wants",
      formulaType: "pct_remaining",
      accountId: accWalletId,
      enabled: true,
      sortOrder: 130,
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
      pctValue: 25,
      isTransferred: m <= 10,
      transferredAt: m <= 10 ? `${yearMonth}-28T12:00:00Z` : null,
      note: "25% ของยอดคงเหลือสุทธิหลังหักรายการจำเป็น",
    });

    // Sample actual transactions for December (current month) & November
    if (m === 12 || m === 11) {
      transactions.push(
        {
          id: generateUUID(),
          yearMonth,
          date: `${yearMonth}-01`,
          type: "income",
          amount: grossIncome - Math.round((grossIncome * pvdRatePct) / 100) - 750 - (m >= 7 ? 2450 : 2100),
          title: "เงินเดือนสุทธิเข้าบัญชี",
          group: "savings_invest",
          accountId: accSalaryId,
          budgetItemId: null,
          note: "หลังหัก PVD, ประกันสังคม และภาษี",
        },
        {
          id: generateUUID(),
          yearMonth,
          date: `${yearMonth}-02`,
          type: "transfer",
          amount: m >= 7 ? 9500 : 8000,
          title: "โอน DCA กองทุนดัชนีโลก",
          group: "savings_invest",
          accountId: accInvestId,
          budgetItemId: dcaItemId,
          note: "ตามแผนอัตโนมัติ",
        },
        {
          id: generateUUID(),
          yearMonth,
          date: `${yearMonth}-03`,
          type: "expense",
          amount: 13500,
          title: "ชำระค่าเช่าคอนโด",
          group: "fixed_bills",
          accountId: accExpenseId,
          budgetItemId: rentItemId,
          note: "โอนให้นิติบุคคล",
        },
        {
          id: generateUUID(),
          yearMonth,
          date: `${yearMonth}-08`,
          type: "expense",
          amount: 1480,
          title: "อาหารกลางวัน & กาแฟสัปดาห์แรก",
          group: "living_food",
          accountId: accWalletId,
          budgetItemId: foodItemId,
          note: "รวมค่ากาแฟพิเศษ",
        },
        {
          id: generateUUID(),
          yearMonth,
          date: `${yearMonth}-15`,
          type: "expense",
          amount: 2150,
          title: "ทานข้าวเย็นกับครอบครัว",
          group: "living_food",
          accountId: accCreditId,
          budgetItemId: foodItemId,
          note: "มื้อพิเศษกลางเดือน",
        },
        {
          id: generateUUID(),
          yearMonth,
          date: `${yearMonth}-19`,
          type: "expense",
          amount: 1650,
          title: "ซื้อของใช้ส่วนตัว / หนังสือ",
          group: "personal_wants",
          accountId: accWalletId,
          budgetItemId: null,
          note: "จากงบไลฟ์สไตล์",
        }
      );
      if (m === 12) {
        transactions.push({
          id: generateUUID(),
          yearMonth,
          date: "2026-12-20",
          type: "income",
          amount: 45000,
          title: "โบนัสปลายปี 2026",
          group: "savings_invest",
          accountId: accSalaryId,
          budgetItemId: null,
          note: "รายรับพิเศษปลายปี",
        });
      }
    }
  }

  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    currency: "THB",
    activeYearMonth: "2026-12",
    accounts,
    months,
    budgetItems,
    transactions,
  };
}
