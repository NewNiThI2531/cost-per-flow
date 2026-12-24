import { LocalBudgetRepository } from "@/lib/repository/local";
import { PostgresBudgetRepository } from "@/lib/repository/postgres";
import type { BudgetRepository } from "@/lib/repository/types";

let localRepo: BudgetRepository | null = null;
let cloudRepo: BudgetRepository | null = null;

export function getLocalRepository(): BudgetRepository {
  if (!localRepo) {
    localRepo = new LocalBudgetRepository();
  }
  return localRepo;
}

export function getPostgresRepository(): BudgetRepository {
  if (!cloudRepo) {
    cloudRepo = new PostgresBudgetRepository();
  }
  return cloudRepo;
}

export function getBudgetRepository(mode: "local" | "cloud" = "local"): BudgetRepository {
  return mode === "cloud" ? getPostgresRepository() : getLocalRepository();
}

export type { BudgetRepository };
