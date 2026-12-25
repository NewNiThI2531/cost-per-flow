import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type {
  Account,
  AccountType,
  BudgetItem,
  CategoryGroup,
  FormulaType,
  MonthPlan,
  SalaryFlowState,
  ScheduleKind,
  Transaction,
  TransactionType,
} from "@/lib/types";
import { generateUUID } from "@/lib/utils";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ensureUuid(id: string | null | undefined): string {
  if (id && UUID_REGEX.test(id)) return id;
  return generateUUID();
}

export async function getUserStateFromDb(userId: string): Promise<SalaryFlowState> {
  const db = getDb();

  const [accRows, monthRows, planRows, itemRows, txRows] = await Promise.all([
    db
      .select()
      .from(schema.accounts)
      .where(eq(schema.accounts.userId, userId))
      .orderBy(asc(schema.accounts.sortOrder)),
    db
      .select()
      .from(schema.months)
      .where(eq(schema.months.userId, userId))
      .orderBy(asc(schema.months.monthKey)),
    db.select().from(schema.installmentPlans).where(eq(schema.installmentPlans.userId, userId)),
    db
      .select()
      .from(schema.budgetItems)
      .where(eq(schema.budgetItems.userId, userId))
      .orderBy(asc(schema.budgetItems.sortOrder)),
    db
      .select()
      .from(schema.transactions)
      .where(eq(schema.transactions.userId, userId))
      .orderBy(desc(schema.transactions.txDate)),
  ]);

  const planById = new Map(planRows.map((p) => [p.id, p]));
  const monthKeyById = new Map(monthRows.map((m) => [m.id, m.monthKey]));

  const accounts: Account[] = accRows.map((a) => ({
    id: a.id,
    name: a.name,
    bank: a.bank,
    accountNumber: a.accountNumber,
    type: (a.type as AccountType) || "savings",
    color: a.color,
    note: a.description,
    isDefaultTransfer: a.isDefaultTransfer,
    sortOrder: a.sortOrder,
  }));

  const months: MonthPlan[] = monthRows.map((m) => ({
    id: m.id,
    yearMonth: m.monthKey,
    grossIncome: m.salary,
    extraIncome: m.travelAllowance,
    pvdRatePct: m.pvdEnabled ? m.pvdRatePct : 0,
    ssoRatePct: m.ssoRatePct,
    ssoCap: m.ssoCap,
    enableSso: m.ssoAutoDeduct,
    note: m.notes,
  }));

  const budgetItems: BudgetItem[] = itemRows.map((i) => {
    const plan = i.installmentPlanId ? planById.get(i.installmentPlanId) : undefined;
    return {
      id: i.id,
      monthId: i.monthId,
      name: i.name,
      group: i.category as CategoryGroup,
      formulaType: i.formulaType as FormulaType,
      accountId: i.accountId,
      enabled: i.enabled,
      sortOrder: i.sortOrder,
      isSso: i.isSso,
      deductedAtSource: i.deductedAtSource,
      fixedAmount: i.amount,
      dailyUnit: i.unit,
      dailyQty: i.qty,
      dailyExtra: i.extra,
      scheduleKind: (i.scheduleKind as ScheduleKind | null) ?? undefined,
      scheduleRate: i.scheduleRate,
      scheduleExtra: i.scheduleExtra,
      scheduleRanges: Array.isArray(i.scheduleRangesJson) ? i.scheduleRangesJson : [],
      scheduleIncludeWeekends: i.scheduleIncludeWeekends,
      pctValue: i.pct,
      installment: plan
        ? {
            currentTerm: plan.currentTerm,
            totalTerms: plan.totalInstallments,
            startMonth: plan.startMonth,
            merchant: plan.merchant || undefined,
          }
        : undefined,
      isTransferred: i.isTransferred,
      transferredAt: i.transferredAt ? i.transferredAt.toISOString() : null,
      note: i.note,
    };
  });

  const transactions: Transaction[] = txRows.map((t) => ({
    id: t.id,
    yearMonth: (t.monthId && monthKeyById.get(t.monthId)) || t.txDate.slice(0, 7),
    date: t.txDate,
    type: t.type as TransactionType,
    amount: t.amount,
    title: t.title,
    group: t.category as CategoryGroup,
    accountId: t.accountId,
    budgetItemId: t.budgetItemId,
    note: t.note,
  }));

  const fallbackMonth = new Date().toISOString().slice(0, 7);
  const activeYearMonth =
    months[0]?.yearMonth ?? fallbackMonth;

  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    currency: "THB",
    activeYearMonth,
    accounts,
    months,
    budgetItems,
    transactions,
  };
}

export async function upsertMonthInDb(userId: string, month: MonthPlan): Promise<MonthPlan> {
  const db = getDb();
  const id = ensureUuid(month.id);
  const year = Number(month.yearMonth.split("-")[0]) || new Date().getFullYear();

  await db
    .insert(schema.months)
    .values({
      id,
      userId,
      monthKey: month.yearMonth,
      year,
      salary: month.grossIncome,
      travelAllowance: month.extraIncome,
      pvdEnabled: month.pvdRatePct > 0,
      pvdRatePct: month.pvdRatePct,
      ssoAutoDeduct: month.enableSso,
      ssoRatePct: month.ssoRatePct,
      ssoCap: month.ssoCap,
      cycleLabel: month.yearMonth,
      notes: month.note,
      scheduleJson: {},
      checkedAccountsJson: [],
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [schema.months.userId, schema.months.monthKey],
      set: {
        year,
        salary: month.grossIncome,
        travelAllowance: month.extraIncome,
        pvdEnabled: month.pvdRatePct > 0,
        pvdRatePct: month.pvdRatePct,
        ssoAutoDeduct: month.enableSso,
        ssoRatePct: month.ssoRatePct,
        ssoCap: month.ssoCap,
        notes: month.note,
        updatedAt: new Date(),
      },
    });

  return { ...month, id };
}

export async function upsertAccountInDb(userId: string, account: Account): Promise<Account> {
  const db = getDb();
  const id = ensureUuid(account.id);

  await db
    .insert(schema.accounts)
    .values({
      id,
      userId,
      name: account.name,
      description: account.note,
      bank: account.bank,
      accountNumber: account.accountNumber,
      type: account.type,
      color: account.color,
      isDefaultTransfer: account.isDefaultTransfer,
      sortOrder: account.sortOrder,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.accounts.id,
      setWhere: eq(schema.accounts.userId, userId),
      set: {
        name: account.name,
        description: account.note,
        bank: account.bank,
        accountNumber: account.accountNumber,
        type: account.type,
        color: account.color,
        isDefaultTransfer: account.isDefaultTransfer,
        sortOrder: account.sortOrder,
        updatedAt: new Date(),
      },
    });

  return { ...account, id };
}

export async function upsertBudgetItemInDb(userId: string, item: BudgetItem): Promise<BudgetItem> {
  const db = getDb();
  const id = ensureUuid(item.id);
  const monthId = ensureUuid(item.monthId);

  let installmentPlanId: string | null = null;
  if (item.installment) {
    // Reuse existing plan ID if item already links to one
    const existingItem = await db
      .select({ installmentPlanId: schema.budgetItems.installmentPlanId })
      .from(schema.budgetItems)
      .where(and(eq(schema.budgetItems.id, id), eq(schema.budgetItems.userId, userId)))
      .limit(1);

    installmentPlanId = existingItem[0]?.installmentPlanId ?? generateUUID();
    await db
      .insert(schema.installmentPlans)
      .values({
        id: installmentPlanId,
        userId,
        name: item.name,
        monthlyAmount: item.fixedAmount,
        startMonth: item.installment.startMonth ?? "2026-01",
        totalInstallments: item.installment.totalTerms,
        currentTerm: item.installment.currentTerm,
        merchant: item.installment.merchant ?? "",
        accountId: item.accountId ? ensureUuid(item.accountId) : null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.installmentPlans.id,
        setWhere: eq(schema.installmentPlans.userId, userId),
        set: {
          name: item.name,
          monthlyAmount: item.fixedAmount,
          startMonth: item.installment.startMonth ?? "2026-01",
          totalInstallments: item.installment.totalTerms,
          currentTerm: item.installment.currentTerm,
          merchant: item.installment.merchant ?? "",
          accountId: item.accountId ? ensureUuid(item.accountId) : null,
          updatedAt: new Date(),
        },
      });
  }

  const kind = item.deductedAtSource || item.isSso ? "secondary" : "main";
  await db
    .insert(schema.budgetItems)
    .values({
      id,
      monthId,
      userId,
      kind,
      category: item.group,
      name: item.name,
      formulaType: item.formulaType,
      amount: item.fixedAmount,
      unit: item.dailyUnit,
      qty: item.dailyQty,
      extra: item.dailyExtra,
      pct: item.pctValue,
      accountId: item.accountId ? ensureUuid(item.accountId) : null,
      note: item.note,
      isSaving: item.group === "savings_invest",
      isSso: item.isSso,
      deductedAtSource: item.deductedAtSource,
      enabled: item.enabled,
      sortOrder: item.sortOrder,
      scheduleKind: item.scheduleKind ?? null,
      scheduleRate: item.scheduleRate,
      scheduleExtra: item.scheduleExtra,
      scheduleRangesJson: item.scheduleRanges,
      scheduleIncludeWeekends: item.scheduleIncludeWeekends,
      installmentPlanId,
      isTransferred: item.isTransferred,
      transferredAt: item.transferredAt ? new Date(item.transferredAt) : null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.budgetItems.id,
      setWhere: eq(schema.budgetItems.userId, userId),
      set: {
        monthId,
        kind,
        category: item.group,
        name: item.name,
        formulaType: item.formulaType,
        amount: item.fixedAmount,
        unit: item.dailyUnit,
        qty: item.dailyQty,
        extra: item.dailyExtra,
        pct: item.pctValue,
        accountId: item.accountId ? ensureUuid(item.accountId) : null,
        note: item.note,
        isSaving: item.group === "savings_invest",
        isSso: item.isSso,
        deductedAtSource: item.deductedAtSource,
        enabled: item.enabled,
        sortOrder: item.sortOrder,
        scheduleKind: item.scheduleKind ?? null,
        scheduleRate: item.scheduleRate,
        scheduleExtra: item.scheduleExtra,
        scheduleRangesJson: item.scheduleRanges,
        scheduleIncludeWeekends: item.scheduleIncludeWeekends,
        installmentPlanId,
        isTransferred: item.isTransferred,
        transferredAt: item.transferredAt ? new Date(item.transferredAt) : null,
        updatedAt: new Date(),
      },
    });

  return { ...item, id };
}

/**
 * Fast single-row update specifically for Transfer Checklist checkboxes.
 * Avoids full upsert + installment lookup round-trips.
 */
export async function toggleBudgetItemTransferredInDb(
  userId: string,
  itemId: string,
  isTransferred: boolean
): Promise<{ id: string; isTransferred: boolean; transferredAt: string | null } | null> {
  const db = getDb();
  const now = new Date();
  const rows = await db
    .update(schema.budgetItems)
    .set({
      isTransferred,
      transferredAt: isTransferred ? now : null,
      updatedAt: now,
    })
    .where(and(eq(schema.budgetItems.id, itemId), eq(schema.budgetItems.userId, userId)))
    .returning({
      id: schema.budgetItems.id,
      isTransferred: schema.budgetItems.isTransferred,
      transferredAt: schema.budgetItems.transferredAt,
    });
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    isTransferred: row.isTransferred,
    transferredAt: row.transferredAt ? row.transferredAt.toISOString() : null,
  };
}

export async function deleteBudgetItemInDb(userId: string, itemId: string): Promise<void> {
  const db = getDb();
  await db
    .delete(schema.budgetItems)
    .where(and(eq(schema.budgetItems.id, itemId), eq(schema.budgetItems.userId, userId)));
}

export async function upsertTransactionInDb(userId: string, tx: Transaction): Promise<Transaction> {
  const db = getDb();
  const id = ensureUuid(tx.id);

  // Resolve month_id by yearMonth for this user
  const monthRows = await db
    .select({ id: schema.months.id })
    .from(schema.months)
    .where(and(eq(schema.months.userId, userId), eq(schema.months.monthKey, tx.yearMonth)))
    .limit(1);
  const monthId = monthRows[0]?.id ?? null;

  await db
    .insert(schema.transactions)
    .values({
      id,
      monthId,
      userId,
      type: tx.type,
      title: tx.title,
      amount: tx.amount,
      category: tx.group,
      accountId: tx.accountId ? ensureUuid(tx.accountId) : null,
      budgetItemId: tx.budgetItemId ? ensureUuid(tx.budgetItemId) : null,
      txDate: tx.date,
      note: tx.note,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.transactions.id,
      setWhere: eq(schema.transactions.userId, userId),
      set: {
        monthId,
        type: tx.type,
        title: tx.title,
        amount: tx.amount,
        category: tx.group,
        accountId: tx.accountId ? ensureUuid(tx.accountId) : null,
        budgetItemId: tx.budgetItemId ? ensureUuid(tx.budgetItemId) : null,
        txDate: tx.date,
        note: tx.note,
        updatedAt: new Date(),
      },
    });

  return { ...tx, id };
}

export async function deleteTransactionInDb(userId: string, txId: string): Promise<void> {
  const db = getDb();
  await db
    .delete(schema.transactions)
    .where(and(eq(schema.transactions.id, txId), eq(schema.transactions.userId, userId)));
}

export interface MigrationSummary {
  accounts: number;
  months: number;
  installmentPlans: number;
  budgetItems: number;
  transactions: number;
}

/**
 * One-time atomic migration from LocalBudgetRepository JSON / localStorage into Postgres.
 * Preserves all UUIDs and uses ON CONFLICT DO UPDATE so re-running never creates duplicates.
 */
export async function migrateStateToPostgres(
  userId: string,
  state: SalaryFlowState
): Promise<MigrationSummary> {
  const db = getDb();

  return db.transaction(async (trx) => {
    const accIdSet = new Set<string>();
    const monthIdByKey = new Map<string, string>();
    const validMonthIds = new Set<string>();
    const validItemIds = new Set<string>();
    let installmentCount = 0;

    // 1. Accounts
    for (const acc of state.accounts) {
      const id = ensureUuid(acc.id);
      accIdSet.add(id);
      await trx
        .insert(schema.accounts)
        .values({
          id,
          userId,
          name: acc.name,
          description: acc.note,
          bank: acc.bank,
          accountNumber: acc.accountNumber,
          type: acc.type,
          color: acc.color,
          isDefaultTransfer: acc.isDefaultTransfer,
          sortOrder: acc.sortOrder,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.accounts.id,
          set: {
            name: acc.name,
            description: acc.note,
            bank: acc.bank,
            accountNumber: acc.accountNumber,
            type: acc.type,
            color: acc.color,
            isDefaultTransfer: acc.isDefaultTransfer,
            sortOrder: acc.sortOrder,
            updatedAt: new Date(),
          },
        });
    }

    // 2. Months
    for (const m of state.months) {
      const id = ensureUuid(m.id);
      const year = Number(m.yearMonth.split("-")[0]) || new Date().getFullYear();
      await trx
        .insert(schema.months)
        .values({
          id,
          userId,
          monthKey: m.yearMonth,
          year,
          salary: m.grossIncome,
          travelAllowance: m.extraIncome,
          pvdEnabled: m.pvdRatePct > 0,
          pvdRatePct: m.pvdRatePct,
          ssoAutoDeduct: m.enableSso,
          ssoRatePct: m.ssoRatePct,
          ssoCap: m.ssoCap,
          cycleLabel: m.yearMonth,
          notes: m.note,
          scheduleJson: {},
          checkedAccountsJson: [],
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [schema.months.userId, schema.months.monthKey],
          set: {
            year,
            salary: m.grossIncome,
            travelAllowance: m.extraIncome,
            pvdEnabled: m.pvdRatePct > 0,
            pvdRatePct: m.pvdRatePct,
            ssoAutoDeduct: m.enableSso,
            ssoRatePct: m.ssoRatePct,
            ssoCap: m.ssoCap,
            notes: m.note,
            updatedAt: new Date(),
          },
        });

      const persisted = await trx
        .select({ id: schema.months.id })
        .from(schema.months)
        .where(and(eq(schema.months.userId, userId), eq(schema.months.monthKey, m.yearMonth)))
        .limit(1);
      const resolvedId = persisted[0]?.id ?? id;
      monthIdByKey.set(m.yearMonth, resolvedId);
      validMonthIds.add(resolvedId);
    }

    // 3. Budget items & extracted installment_plans
    const origMonthIdToResolved = new Map<string, string>();
    for (const m of state.months) {
      const resolved = monthIdByKey.get(m.yearMonth);
      if (resolved) origMonthIdToResolved.set(m.id, resolved);
    }

    for (const item of state.budgetItems) {
      const resolvedMonthId = origMonthIdToResolved.get(item.monthId) ?? ensureUuid(item.monthId);
      if (!validMonthIds.has(resolvedMonthId)) continue;

      const id = ensureUuid(item.id);
      const accountId =
        item.accountId && accIdSet.has(item.accountId) ? item.accountId : null;

      let installmentPlanId: string | null = null;
      if (item.installment) {
        installmentPlanId = generateUUID();
        installmentCount += 1;
        await trx
          .insert(schema.installmentPlans)
          .values({
            id: installmentPlanId,
            userId,
            name: item.name,
            monthlyAmount: item.fixedAmount,
            startMonth: item.installment.startMonth ?? "2026-01",
            totalInstallments: item.installment.totalTerms,
            currentTerm: item.installment.currentTerm,
            merchant: item.installment.merchant ?? "",
            accountId,
            updatedAt: new Date(),
          })
          .onConflictDoNothing();
      }

      const kind = item.deductedAtSource || item.isSso ? "secondary" : "main";
      validItemIds.add(id);

      await trx
        .insert(schema.budgetItems)
        .values({
          id,
          monthId: resolvedMonthId,
          userId,
          kind,
          category: item.group,
          name: item.name,
          formulaType: item.formulaType,
          amount: item.fixedAmount,
          unit: item.dailyUnit,
          qty: item.dailyQty,
          extra: item.dailyExtra,
          pct: item.pctValue,
          accountId,
          note: item.note,
          isSaving: item.group === "savings_invest",
          isSso: item.isSso,
          deductedAtSource: item.deductedAtSource,
          enabled: item.enabled,
          sortOrder: item.sortOrder,
          scheduleKind: item.scheduleKind ?? null,
          scheduleRate: item.scheduleRate,
          scheduleExtra: item.scheduleExtra,
          scheduleRangesJson: item.scheduleRanges,
          scheduleIncludeWeekends: item.scheduleIncludeWeekends,
          installmentPlanId,
          isTransferred: item.isTransferred,
          transferredAt: item.transferredAt ? new Date(item.transferredAt) : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.budgetItems.id,
          set: {
            monthId: resolvedMonthId,
            kind,
            category: item.group,
            name: item.name,
            formulaType: item.formulaType,
            amount: item.fixedAmount,
            unit: item.dailyUnit,
            qty: item.dailyQty,
            extra: item.dailyExtra,
            pct: item.pctValue,
            accountId,
            note: item.note,
            isSaving: item.group === "savings_invest",
            isSso: item.isSso,
            deductedAtSource: item.deductedAtSource,
            enabled: item.enabled,
            sortOrder: item.sortOrder,
            scheduleKind: item.scheduleKind ?? null,
            scheduleRate: item.scheduleRate,
            scheduleExtra: item.scheduleExtra,
            scheduleRangesJson: item.scheduleRanges,
            scheduleIncludeWeekends: item.scheduleIncludeWeekends,
            isTransferred: item.isTransferred,
            transferredAt: item.transferredAt ? new Date(item.transferredAt) : null,
            updatedAt: new Date(),
          },
        });
    }

    // 4. Transactions
    for (const tx of state.transactions) {
      const id = ensureUuid(tx.id);
      const monthId = monthIdByKey.get(tx.yearMonth) ?? null;
      const accountId = tx.accountId && accIdSet.has(tx.accountId) ? tx.accountId : null;
      const budgetItemId =
        tx.budgetItemId && validItemIds.has(tx.budgetItemId) ? tx.budgetItemId : null;

      await trx
        .insert(schema.transactions)
        .values({
          id,
          monthId,
          userId,
          type: tx.type,
          title: tx.title,
          amount: tx.amount,
          category: tx.group,
          accountId,
          budgetItemId,
          txDate: tx.date,
          note: tx.note,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.transactions.id,
          set: {
            monthId,
            type: tx.type,
            title: tx.title,
            amount: tx.amount,
            category: tx.group,
            accountId,
            budgetItemId,
            txDate: tx.date,
            note: tx.note,
            updatedAt: new Date(),
          },
        });
    }

    return {
      accounts: accIdSet.size,
      months: validMonthIds.size,
      installmentPlans: installmentCount,
      budgetItems: validItemIds.size,
      transactions: state.transactions.length,
    };
  });
}
