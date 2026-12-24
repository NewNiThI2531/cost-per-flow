import { createSeedState } from "@/lib/repository/seed";
import type { BudgetRepository } from "@/lib/repository/types";
import {
  SalaryFlowStateSchema,
  type Account,
  type BudgetItem,
  type MonthPlan,
  type SalaryFlowState,
  type Transaction,
} from "@/lib/types";

/**
 * Phase 2 Repository implementation backed by authenticated Next.js Route Handlers
 * and Neon Postgres + Drizzle ORM. Conforms strictly to BudgetRepository.
 */
export class PostgresBudgetRepository implements BudgetRepository {
  private async request<T>(input: string, init?: RequestInit): Promise<T> {
    const res = await fetch(input, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });

    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body.error) message = body.error;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(message);
    }

    return (await res.json()) as T;
  }

  async getState(): Promise<SalaryFlowState> {
    const data = await this.request<SalaryFlowState>("/api/state");
    return SalaryFlowStateSchema.parse(data);
  }

  async saveMonth(month: MonthPlan): Promise<MonthPlan> {
    return this.request<MonthPlan>("/api/months", {
      method: "PUT",
      body: JSON.stringify(month),
    });
  }

  async upsertBudgetItem(item: BudgetItem): Promise<BudgetItem> {
    return this.request<BudgetItem>("/api/budget-items", {
      method: "PUT",
      body: JSON.stringify(item),
    });
  }

  async deleteBudgetItem(itemId: string): Promise<void> {
    await this.request<{ ok: boolean }>(`/api/budget-items?id=${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    });
  }

  async upsertTransaction(tx: Transaction): Promise<Transaction> {
    return this.request<Transaction>("/api/transactions", {
      method: "PUT",
      body: JSON.stringify(tx),
    });
  }

  async deleteTransaction(txId: string): Promise<void> {
    await this.request<{ ok: boolean }>(`/api/transactions?id=${encodeURIComponent(txId)}`, {
      method: "DELETE",
    });
  }

  async upsertAccount(account: Account): Promise<Account> {
    return this.request<Account>("/api/accounts", {
      method: "PUT",
      body: JSON.stringify(account),
    });
  }

  async exportJson(): Promise<string> {
    const state = await this.getState();
    return JSON.stringify(state, null, 2);
  }

  async importJson(json: string): Promise<SalaryFlowState> {
    let raw: unknown;
    try {
      raw = JSON.parse(json);
    } catch {
      throw new Error("ไฟล์ JSON ไม่ถูกต้อง (Invalid JSON syntax)");
    }
    const validated = SalaryFlowStateSchema.safeParse(raw);
    if (!validated.success) {
      const first = validated.error.issues[0];
      throw new Error(
        `โครงสร้างข้อมูลไม่ตรงตาม Schema: ${first?.path.join(".") ?? ""} ${first?.message ?? ""}`.trim()
      );
    }
    const res = await this.request<{ ok: boolean; state: SalaryFlowState }>("/api/migrate", {
      method: "POST",
      body: JSON.stringify(validated.data),
    });
    return SalaryFlowStateSchema.parse(res.state);
  }

  async resetToSeed(): Promise<SalaryFlowState> {
    const seed = createSeedState();
    const res = await this.request<{ ok: boolean; state: SalaryFlowState }>("/api/migrate", {
      method: "POST",
      body: JSON.stringify(seed),
    });
    return SalaryFlowStateSchema.parse(res.state);
  }
}
