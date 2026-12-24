import { describe, expect, it } from "vitest";
import { computeMonthFlow } from "@/lib/engine";
import { LocalBudgetRepository } from "@/lib/repository/local";
import { generateUUID } from "@/lib/utils";

describe("LocalBudgetRepository", () => {
  it("seeds 12 months with UUIDs and valid strict invariants across every month", async () => {
    const repo = new LocalBudgetRepository();
    const state = await repo.getState();

    expect(state.months).toHaveLength(12);
    expect(state.accounts.length).toBeGreaterThanOrEqual(5);
    expect(state.budgetItems.length).toBeGreaterThan(50);

    // Every entity uses a non-empty UUID-like string
    for (const acc of state.accounts) {
      expect(acc.id).toMatch(/^[0-9a-f-]{36}$/i);
    }
    for (const month of state.months) {
      expect(month.id).toMatch(/^[0-9a-f-]{36}$/i);
      const items = state.budgetItems.filter((i) => i.monthId === month.id);
      const result = computeMonthFlow(month, items);
      expect(result.invariantValid).toBe(true);
      expect(result.invariantDiff).toBe(0);
    }
  });

  it("supports upsert/delete and JSON export/import round-trip", async () => {
    const repo = new LocalBudgetRepository();
    const initial = await repo.getState();
    const month = initial.months[0]!;

    const newItem = await repo.upsertBudgetItem({
      id: generateUUID(),
      monthId: month.id,
      name: "Test Budget Item",
      group: "personal_wants",
      formulaType: "fixed",
      accountId: initial.accounts[0]?.id ?? null,
      enabled: true,
      sortOrder: 999,
      isSso: false,
      deductedAtSource: false,
      fixedAmount: 1234,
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
      note: "roundtrip",
    });

    const json = await repo.exportJson();
    expect(json).toContain("Test Budget Item");

    const repo2 = new LocalBudgetRepository();
    const imported = await repo2.importJson(json);
    expect(imported.budgetItems.some((i) => i.id === newItem.id)).toBe(true);

    await repo2.deleteBudgetItem(newItem.id);
    const afterDelete = await repo2.getState();
    expect(afterDelete.budgetItems.some((i) => i.id === newItem.id)).toBe(false);
  });

  it("rejects invalid JSON on importJson", async () => {
    const repo = new LocalBudgetRepository();
    await expect(repo.importJson("{bad")).rejects.toThrow();
    await expect(repo.importJson('{"foo":"bar"}')).rejects.toThrow();
  });
});
