import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { DateRange } from "@/lib/types";

/**
 * SalaryFlow — Normalized Postgres Schema (Drizzle ORM)
 * Matches Phase 1 UUID-based entities so localStorage -> Postgres migration requires zero ID remapping.
 */

export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull().default(""),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("auth_sessions_user_id_idx").on(table.userId)]
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    bank: text("bank").notNull().default(""),
    accountNumber: text("account_number").notNull().default(""),
    type: text("type").notNull().default("savings"),
    color: text("color").notNull().default("#1b7fb3"),
    isDefaultTransfer: boolean("is_default_transfer").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("accounts_user_id_idx").on(table.userId)]
);

export const months = pgTable(
  "months",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    monthKey: text("month_key").notNull(), // YYYY-MM
    year: integer("year").notNull(),
    salary: doublePrecision("salary").notNull().default(0),
    travelAllowance: doublePrecision("travel_allowance").notNull().default(0),
    pvdEnabled: boolean("pvd_enabled").notNull().default(true),
    pvdRatePct: doublePrecision("pvd_rate_pct").notNull().default(5),
    ssoAutoDeduct: boolean("sso_auto_deduct").notNull().default(true),
    ssoRatePct: doublePrecision("sso_rate_pct").notNull().default(5),
    ssoCap: doublePrecision("sso_cap").notNull().default(750),
    cycleLabel: text("cycle_label").notNull().default(""),
    notes: text("notes").notNull().default(""),
    scheduleJson: jsonb("schedule_json").$type<Record<string, unknown>>().notNull().default({}),
    checkedAccountsJson: jsonb("checked_accounts_json").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("months_user_month_key_uidx").on(table.userId, table.monthKey),
    index("months_user_id_idx").on(table.userId),
  ]
);

export const installmentPlans = pgTable(
  "installment_plans",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    monthlyAmount: doublePrecision("monthly_amount").notNull().default(0),
    startMonth: text("start_month").notNull().default("2026-01"),
    totalInstallments: integer("total_installments").notNull().default(1),
    currentTerm: integer("current_term").notNull().default(1),
    merchant: text("merchant").notNull().default(""),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("installment_plans_user_id_idx").on(table.userId)]
);

export const budgetItems = pgTable(
  "budget_items",
  {
    id: uuid("id").primaryKey(),
    monthId: uuid("month_id")
      .notNull()
      .references(() => months.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("main"), // 'main' | 'secondary'
    category: text("category").notNull(),
    name: text("name").notNull(),
    formulaType: text("formula_type").notNull(),
    amount: doublePrecision("amount").notNull().default(0),
    unit: doublePrecision("unit").notNull().default(0),
    qty: doublePrecision("qty").notNull().default(0),
    extra: doublePrecision("extra").notNull().default(0),
    pct: doublePrecision("pct").notNull().default(0),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    note: text("note").notNull().default(""),
    isSaving: boolean("is_saving").notNull().default(false),
    isSso: boolean("is_sso").notNull().default(false),
    deductedAtSource: boolean("deducted_at_source").notNull().default(false),
    enabled: boolean("enabled").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),

    // Schedule metadata
    scheduleKind: text("schedule_kind"),
    scheduleRate: doublePrecision("schedule_rate").notNull().default(0),
    scheduleExtra: doublePrecision("schedule_extra").notNull().default(0),
    scheduleRangesJson: jsonb("schedule_ranges_json").$type<DateRange[]>().notNull().default([]),
    scheduleIncludeWeekends: boolean("schedule_include_weekends").notNull().default(false),

    // Installment link
    installmentPlanId: uuid("installment_plan_id").references(() => installmentPlans.id, {
      onDelete: "set null",
    }),

    // Transfer checklist
    isTransferred: boolean("is_transferred").notNull().default(false),
    transferredAt: timestamp("transferred_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("budget_items_month_id_idx").on(table.monthId),
    index("budget_items_user_id_idx").on(table.userId),
  ]
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey(),
    monthId: uuid("month_id").references(() => months.id, { onDelete: "set null" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // 'income' | 'expense' | 'transfer'
    title: text("title").notNull(),
    amount: doublePrecision("amount").notNull(),
    category: text("category").notNull(),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    budgetItemId: uuid("budget_item_id").references(() => budgetItems.id, { onDelete: "set null" }),
    txDate: text("tx_date").notNull(), // YYYY-MM-DD
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("transactions_user_id_idx").on(table.userId),
    index("transactions_month_id_idx").on(table.monthId),
  ]
);

export type DbUser = typeof users.$inferSelect;
export type DbAccount = typeof accounts.$inferSelect;
export type DbMonth = typeof months.$inferSelect;
export type DbInstallmentPlan = typeof installmentPlans.$inferSelect;
export type DbBudgetItem = typeof budgetItems.$inferSelect;
export type DbTransaction = typeof transactions.$inferSelect;
