import {
  AccountSchema,
  BudgetItemSchema,
  MonthPlanSchema,
  SalaryFlowStateSchema,
  TransactionSchema,
  type Account,
  type BudgetItem,
  type MonthPlan,
  type SalaryFlowState,
  type Transaction,
} from "@/lib/types";
import { createSeedState } from "@/lib/repository/seed";
import type { BudgetRepository } from "@/lib/repository/types";

const STORAGE_KEY = "salaryflow:v1:state";

export class LocalBudgetRepository implements BudgetRepository {
  private memoryFallback: SalaryFlowState | null = null;

  private isStorageAvailable(): boolean {
    try {
      if (typeof window === "undefined" || !window.localStorage) return false;
      const testKey = "__sf_probe__";
      window.localStorage.setItem(testKey, "1");
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  private readRaw(): SalaryFlowState {
    if (!this.isStorageAvailable()) {
      if (!this.memoryFallback) {
        this.memoryFallback = createSeedState();
      }
      return structuredClone(this.memoryFallback);
    }

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      this.writeRaw(seed);
      return structuredClone(seed);
    }

    try {
      const parsed = JSON.parse(raw);
      const validated = SalaryFlowStateSchema.safeParse(parsed);
      if (validated.success) {
        return validated.data;
      }
    } catch {
      // Fall through and re-seed on corrupt storage
    }

    const seed = createSeedState();
    this.writeRaw(seed);
    return structuredClone(seed);
  }

  private writeRaw(state: SalaryFlowState): void {
    const stamped: SalaryFlowState = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    const validated = SalaryFlowStateSchema.parse(stamped);
    if (!this.isStorageAvailable()) {
      this.memoryFallback = structuredClone(validated);
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(validated));
  }

  async getState(): Promise<SalaryFlowState> {
    return this.readRaw();
  }

  async saveMonth(month: MonthPlan): Promise<MonthPlan> {
    const parsed = MonthPlanSchema.parse(month);
    const state = this.readRaw();
    const idx = state.months.findIndex(
      (m) => m.id === parsed.id || m.yearMonth === parsed.yearMonth
    );
    if (idx >= 0) {
      state.months[idx] = parsed;
    } else {
      state.months.push(parsed);
      state.months.sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));
    }
    state.activeYearMonth = parsed.yearMonth;
    this.writeRaw(state);
    return parsed;
  }

  async upsertBudgetItem(item: BudgetItem): Promise<BudgetItem> {
    const parsed = BudgetItemSchema.parse(item);
    const state = this.readRaw();
    const idx = state.budgetItems.findIndex((i) => i.id === parsed.id);
    if (idx >= 0) {
      state.budgetItems[idx] = parsed;
    } else {
      state.budgetItems.push(parsed);
    }
    this.writeRaw(state);
    return parsed;
  }

  async deleteBudgetItem(itemId: string): Promise<void> {
    const state = this.readRaw();
    state.budgetItems = state.budgetItems.filter((i) => i.id !== itemId);
    // Detach references from transactions cleanly
    state.transactions = state.transactions.map((t) =>
      t.budgetItemId === itemId ? { ...t, budgetItemId: null } : t
    );
    this.writeRaw(state);
  }

  async upsertTransaction(tx: Transaction): Promise<Transaction> {
    const parsed = TransactionSchema.parse(tx);
    const state = this.readRaw();
    const idx = state.transactions.findIndex((t) => t.id === parsed.id);
    if (idx >= 0) {
      state.transactions[idx] = parsed;
    } else {
      state.transactions.push(parsed);
    }
    state.transactions.sort((a, b) => b.date.localeCompare(a.date));
    this.writeRaw(state);
    return parsed;
  }

  async deleteTransaction(txId: string): Promise<void> {
    const state = this.readRaw();
    state.transactions = state.transactions.filter((t) => t.id !== txId);
    this.writeRaw(state);
  }

  async upsertAccount(account: Account): Promise<Account> {
    const parsed = AccountSchema.parse(account);
    const state = this.readRaw();
    const idx = state.accounts.findIndex((a) => a.id === parsed.id);
    if (idx >= 0) {
      state.accounts[idx] = parsed;
    } else {
      state.accounts.push(parsed);
      state.accounts.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    this.writeRaw(state);
    return parsed;
  }

  async exportJson(): Promise<string> {
    const state = this.readRaw();
    return JSON.stringify(state, null, 2);
  }

  async importJson(json: string): Promise<SalaryFlowState> {
    let raw: unknown;
    try {
      raw = JSON.parse(json);
    } catch {
      throw new Error("ไฟล์ JSON ไม่ถูกต้อง (Invalid JSON syntax)");
    }
    const result = SalaryFlowStateSchema.safeParse(raw);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      throw new Error(
        `โครงสร้างข้อมูลไม่ตรงตาม Schema: ${firstIssue?.path.join(".") ?? ""} ${firstIssue?.message ?? ""}`.trim()
      );
    }
    this.writeRaw(result.data);
    return result.data;
  }

  async resetToSeed(): Promise<SalaryFlowState> {
    const seed = createSeedState();
    this.writeRaw(seed);
    return seed;
  }
}
