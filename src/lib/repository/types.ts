import type { Account, BudgetItem, MonthPlan, SalaryFlowState, Transaction } from "@/lib/types";

export interface BudgetRepository {
  getState(): Promise<SalaryFlowState>;
  saveMonth(month: MonthPlan): Promise<MonthPlan>;
  upsertBudgetItem(item: BudgetItem): Promise<BudgetItem>;
  deleteBudgetItem(itemId: string): Promise<void>;
  upsertTransaction(tx: Transaction): Promise<Transaction>;
  deleteTransaction(txId: string): Promise<void>;
  upsertAccount(account: Account): Promise<Account>;
  exportJson(): Promise<string>;
  importJson(json: string): Promise<SalaryFlowState>;
  resetToSeed(): Promise<SalaryFlowState>;
}
