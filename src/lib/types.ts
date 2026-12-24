import { z } from "zod";

export const YearMonthSchema = z.string().regex(/^\d{4}-\d{2}$/, "Expected YYYY-MM");
export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

export const CategoryGroupSchema = z.enum([
  "source_deduction",
  "savings_invest",
  "fixed_bills",
  "living_food",
  "trip_weekend",
  "installments",
  "personal_wants",
]);
export type CategoryGroup = z.infer<typeof CategoryGroupSchema>;

export const FormulaTypeSchema = z.enum([
  "fixed",
  "daily",
  "schedule",
  "pct_income",
  "pct_remaining",
]);
export type FormulaType = z.infer<typeof FormulaTypeSchema>;

export const ScheduleKindSchema = z.enum(["food", "trip"]);
export type ScheduleKind = z.infer<typeof ScheduleKindSchema>;

export const DateRangeSchema = z.object({
  id: z.string().min(1),
  startDate: IsoDateSchema,
  endDate: IsoDateSchema,
  label: z.string().optional(),
  ratePerDay: z.number().nonnegative().optional(),
});
export type DateRange = z.infer<typeof DateRangeSchema>;

export const InstallmentPlanSchema = z.object({
  currentTerm: z.number().int().positive(),
  totalTerms: z.number().int().positive(),
  startMonth: YearMonthSchema.optional(),
  merchant: z.string().optional(),
});
export type InstallmentPlan = z.infer<typeof InstallmentPlanSchema>;

export const BudgetItemSchema = z.object({
  id: z.string().min(1),
  monthId: z.string().min(1),
  name: z.string().min(1),
  group: CategoryGroupSchema,
  formulaType: FormulaTypeSchema,
  accountId: z.string().nullable(),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().default(0),

  // Source deduction flags
  isSso: z.boolean().default(false),
  deductedAtSource: z.boolean().default(false),

  // Formula parameters
  fixedAmount: z.number().nonnegative().default(0),
  dailyUnit: z.number().nonnegative().default(0),
  dailyQty: z.number().nonnegative().default(0),
  dailyExtra: z.number().default(0),

  // Schedule formula (Food & Trip/Weekend)
  scheduleKind: ScheduleKindSchema.optional(),
  scheduleRate: z.number().nonnegative().default(0),
  scheduleExtra: z.number().default(0),
  scheduleRanges: z.array(DateRangeSchema).default([]),
  scheduleIncludeWeekends: z.boolean().default(false),

  // Percentage formulas
  pctValue: z.number().nonnegative().max(100).default(0),

  // Optional installment metadata
  installment: InstallmentPlanSchema.optional(),

  // Checklist tracking
  isTransferred: z.boolean().default(false),
  transferredAt: z.string().nullable().default(null),

  note: z.string().default(""),
});
export type BudgetItem = z.infer<typeof BudgetItemSchema>;

export const AccountTypeSchema = z.enum([
  "salary",
  "savings",
  "investment",
  "expense",
  "credit",
  "wallet",
]);
export type AccountType = z.infer<typeof AccountTypeSchema>;

export const AccountSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  bank: z.string().default(""),
  accountNumber: z.string().default(""),
  type: AccountTypeSchema,
  color: z.string().default("#1b7fb3"),
  note: z.string().default(""),
  isDefaultTransfer: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});
export type Account = z.infer<typeof AccountSchema>;

export const MonthPlanSchema = z.object({
  id: z.string().min(1),
  yearMonth: YearMonthSchema,
  grossIncome: z.number().nonnegative(),
  extraIncome: z.number().nonnegative().default(0),
  pvdRatePct: z.number().nonnegative().max(15).default(5),
  ssoRatePct: z.number().nonnegative().max(10).default(5),
  ssoCap: z.number().nonnegative().default(750),
  enableSso: z.boolean().default(true),
  note: z.string().default(""),
});
export type MonthPlan = z.infer<typeof MonthPlanSchema>;

export const TransactionTypeSchema = z.enum(["income", "expense", "transfer"]);
export type TransactionType = z.infer<typeof TransactionTypeSchema>;

export const TransactionSchema = z.object({
  id: z.string().min(1),
  yearMonth: YearMonthSchema,
  date: IsoDateSchema,
  type: TransactionTypeSchema,
  amount: z.number().positive(),
  title: z.string().min(1),
  group: CategoryGroupSchema,
  accountId: z.string().nullable(),
  budgetItemId: z.string().nullable().default(null),
  note: z.string().default(""),
});
export type Transaction = z.infer<typeof TransactionSchema>;

export const SalaryFlowStateSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  updatedAt: z.string(),
  currency: z.literal("THB").default("THB"),
  activeYearMonth: YearMonthSchema,
  accounts: z.array(AccountSchema),
  months: z.array(MonthPlanSchema),
  budgetItems: z.array(BudgetItemSchema),
  transactions: z.array(TransactionSchema),
});
export type SalaryFlowState = z.infer<typeof SalaryFlowStateSchema>;

export const CATEGORY_META: Record<
  CategoryGroup,
  { label: string; labelEn: string; accent: string; badgeBg: string; badgeText: string; order: number }
> = {
  source_deduction: {
    label: "หัก ณ ที่จ่าย",
    labelEn: "At Source",
    accent: "#583c59",
    badgeBg: "bg-[#efe9f0]",
    badgeText: "text-[#583c59]",
    order: 0,
  },
  savings_invest: {
    label: "ออมและลงทุน",
    labelEn: "Savings & Invest",
    accent: "#1b7fb3",
    badgeBg: "bg-[#e1f0f8]",
    badgeText: "text-[#146089]",
    order: 1,
  },
  fixed_bills: {
    label: "บิลและค่าคงที่",
    labelEn: "Fixed Bills",
    accent: "#133e63",
    badgeBg: "bg-[#e3eaf1]",
    badgeText: "text-[#133e63]",
    order: 2,
  },
  living_food: {
    label: "ค่าอาหารและเดินทาง",
    labelEn: "Food & Daily",
    accent: "#1c72a3",
    badgeBg: "bg-[#e2eff7]",
    badgeText: "text-[#145981]",
    order: 3,
  },
  trip_weekend: {
    label: "ทริป / วันหยุดสุดสัปดาห์",
    labelEn: "Trip & Weekend",
    accent: "#b55d78",
    badgeBg: "bg-[#f5e6eb]",
    badgeText: "text-[#8e4159]",
    order: 4,
  },
  installments: {
    label: "รายการผ่อนชำระ",
    labelEn: "Installments",
    accent: "#9e4d68",
    badgeBg: "bg-[#f3e4e9]",
    badgeText: "text-[#823b53]",
    order: 5,
  },
  personal_wants: {
    label: "ส่วนตัวและไลฟ์สไตล์",
    labelEn: "Lifestyle",
    accent: "#4a647c",
    badgeBg: "bg-[#e5ebf0]",
    badgeText: "text-[#364d63]",
    order: 6,
  },
};

export const FORMULA_META: Record<FormulaType, { label: string; short: string }> = {
  fixed: { label: "จำนวนคงที่", short: "Fixed" },
  daily: { label: "รายวัน (หน่วย × วัน + เพิ่ม)", short: "Daily" },
  schedule: { label: "ปฏิทินช่วงวัน (Food/Trip)", short: "Schedule" },
  pct_income: { label: "% ของรายได้รวม", short: "% Income" },
  pct_remaining: { label: "% ของยอดคงเหลือ", short: "% Remain" },
};

export const ACCOUNT_TYPE_META: Record<AccountType, { label: string }> = {
  salary: { label: "บัญชีเงินเดือน" },
  savings: { label: "บัญชีออมทรัพย์" },
  investment: { label: "บัญชีลงทุน / กองทุน" },
  expense: { label: "บัญชีค่าใช้จ่าย" },
  credit: { label: "บัตรเครดิต" },
  wallet: { label: "กระเป๋าเงิน / e-Wallet" },
};
