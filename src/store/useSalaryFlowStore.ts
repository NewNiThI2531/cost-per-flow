"use client";

import { create } from "zustand";
import {
  getBudgetRepository,
  getLocalRepository,
  getPostgresRepository,
} from "@/lib/repository";
import {
  SalaryFlowStateSchema,
  type Account,
  type BudgetItem,
  type MonthPlan,
  type SalaryFlowState,
  type Transaction,
} from "@/lib/types";

export type AppTab = "plan" | "ledger" | "checklist" | "annual" | "accounts";
export type StorageMode = "local" | "cloud";

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  name: string;
}

export interface MigrationSummary {
  accounts: number;
  months: number;
  installmentPlans: number;
  budgetItems: number;
  transactions: number;
}

interface SalaryFlowStore {
  state: SalaryFlowState | null;
  activeTab: AppTab;
  storageMode: StorageMode;
  cloudConfigured: boolean;
  authUser: SessionUser | null;
  isLoading: boolean;
  error: string | null;
  toast: { id: number; message: string; kind: "success" | "error" | "info" } | null;

  hydrate: () => Promise<void>;
  setActiveTab: (tab: AppTab) => void;
  setActiveYearMonth: (yearMonth: string) => Promise<void>;
  saveMonth: (month: MonthPlan) => Promise<void>;
  upsertBudgetItem: (item: BudgetItem) => Promise<void>;
  deleteBudgetItem: (itemId: string) => Promise<void>;
  toggleItemTransferred: (itemId: string) => Promise<void>;
  upsertTransaction: (tx: Transaction) => Promise<void>;
  deleteTransaction: (txId: string) => Promise<void>;
  upsertAccount: (account: Account) => Promise<void>;
  exportJson: () => Promise<string>;
  importJson: (json: string) => Promise<void>;
  resetToSeed: () => Promise<void>;

  // Phase 2 Cloud Auth & Migration
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (payload: {
    displayName?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<void>;
  migrateToCloud: (jsonOverride?: string) => Promise<MigrationSummary>;

  showToast: (message: string, kind?: "success" | "error" | "info") => void;
  clearToast: () => void;
}

function activeRepo(mode: StorageMode) {
  return getBudgetRepository(mode);
}

export const useSalaryFlowStore = create<SalaryFlowStore>((set, get) => ({
  state: null,
  activeTab: "plan",
  storageMode: "local",
  cloudConfigured: false,
  authUser: null,
  isLoading: true,
  error: null,
  toast: null,

  hydrate: async () => {
    set({ isLoading: true, error: null });
    try {
      const configuredPref = process.env.NEXT_PUBLIC_STORAGE_MODE ?? "auto";
      let cloudConfigured = false;
      let authUser: SessionUser | null = null;

      if (configuredPref !== "local") {
        try {
          const res = await fetch("/api/auth/session", { cache: "no-store" });
          if (res.ok) {
            const payload = (await res.json()) as {
              configured: boolean;
              user: SessionUser | null;
            };
            cloudConfigured = payload.configured;
            authUser = payload.user;
          }
        } catch {
          cloudConfigured = false;
          authUser = null;
        }
      }

      const mode: StorageMode =
        cloudConfigured && authUser ? "cloud" : "local";

      let data: SalaryFlowState;
      if (mode === "cloud") {
        // Strictly read from Postgres when authenticated — no mock/local fallback
        data = await getPostgresRepository().getState();
      } else {
        data = await getLocalRepository().getState();
      }

      set({
        state: data,
        storageMode: mode,
        cloudConfigured,
        authUser,
        isLoading: false,
      });
    } catch (err) {
      // Fall back cleanly to local mode so UI stays usable
      try {
        const localData = await getLocalRepository().getState();
        set({
          state: localData,
          storageMode: "local",
          isLoading: false,
          error: err instanceof Error ? err.message : null,
        });
      } catch (localErr) {
        set({
          isLoading: false,
          error: localErr instanceof Error ? localErr.message : "ไม่สามารถโหลดข้อมูลได้",
        });
      }
    }
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  setActiveYearMonth: async (yearMonth) => {
    const { state, storageMode } = get();
    if (!state) return;
    const month = state.months.find((m) => m.yearMonth === yearMonth);
    if (!month) return;
    if (storageMode === "cloud") {
      set({ state: { ...state, activeYearMonth: yearMonth } });
      return;
    }
    const repo = activeRepo(storageMode);
    await repo.saveMonth(month);
    const refreshed = await repo.getState();
    set({ state: refreshed });
  },

  saveMonth: async (month) => {
    const repo = activeRepo(get().storageMode);
    await repo.saveMonth(month);
    const refreshed = await repo.getState();
    set({ state: refreshed });
    get().showToast("บันทึกแผนเดือนนี้เรียบร้อย", "success");
  },

  upsertBudgetItem: async (item) => {
    const repo = activeRepo(get().storageMode);
    await repo.upsertBudgetItem(item);
    const refreshed = await repo.getState();
    set({ state: refreshed });
    get().showToast(`บันทึก "${item.name}" แล้ว`, "success");
  },

  deleteBudgetItem: async (itemId) => {
    const repo = activeRepo(get().storageMode);
    await repo.deleteBudgetItem(itemId);
    const refreshed = await repo.getState();
    set({ state: refreshed });
    get().showToast("ลบรายการเรียบร้อย", "info");
  },

  toggleItemTransferred: async (itemId) => {
    const { state, storageMode } = get();
    if (!state) return;
    const found = state.budgetItems.find((i) => i.id === itemId);
    if (!found) return;
    const nextTransferred = !found.isTransferred;
    const repo = activeRepo(storageMode);
    await repo.upsertBudgetItem({
      ...found,
      isTransferred: nextTransferred,
      transferredAt: nextTransferred ? new Date().toISOString() : null,
    });
    const refreshed = await repo.getState();
    set({ state: refreshed });
  },

  upsertTransaction: async (tx) => {
    const repo = activeRepo(get().storageMode);
    await repo.upsertTransaction(tx);
    const refreshed = await repo.getState();
    set({ state: refreshed });
    get().showToast(`บันทึกรายการ "${tx.title}" แล้ว`, "success");
  },

  deleteTransaction: async (txId) => {
    const repo = activeRepo(get().storageMode);
    await repo.deleteTransaction(txId);
    const refreshed = await repo.getState();
    set({ state: refreshed });
    get().showToast("ลบรายการบันทึกจริงแล้ว", "info");
  },

  upsertAccount: async (account) => {
    const repo = activeRepo(get().storageMode);
    await repo.upsertAccount(account);
    const refreshed = await repo.getState();
    set({ state: refreshed });
    get().showToast(`บันทึกบัญชี "${account.name}" แล้ว`, "success");
  },

  exportJson: async () => {
    const repo = activeRepo(get().storageMode);
    return repo.exportJson();
  },

  importJson: async (json) => {
    const repo = activeRepo(get().storageMode);
    const data = await repo.importJson(json);
    set({ state: data });
    get().showToast("นำเข้าข้อมูล JSON สำเร็จ", "success");
  },

  resetToSeed: async () => {
    const repo = activeRepo(get().storageMode);
    const data = await repo.resetToSeed();
    set({ state: data });
    get().showToast("รีเซ็ตเป็นข้อมูลตัวอย่าง 12 เดือนแล้ว", "info");
  },

  login: async (identifier, password) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: identifier, password }),
    });
    const payload = (await res.json()) as { user?: SessionUser; error?: string };
    if (!res.ok || !payload.user) {
      throw new Error(payload.error ?? "เข้าสู่ระบบไม่สำเร็จ");
    }
    set({ authUser: payload.user });
    await get().hydrate();
    get().showToast(`ยินดีต้อนรับ ${payload.user.name}`, "success");
  },

  register: async (email, password, name) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name }),
    });
    const payload = (await res.json()) as { user?: SessionUser; error?: string };
    if (!res.ok || !payload.user) {
      throw new Error(payload.error ?? "สมัครสมาชิกไม่สำเร็จ");
    }
    set({ authUser: payload.user });
    await get().hydrate();
    get().showToast("สมัครสมาชิกสำเร็จ", "success");
  },

  logout: async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    set({ authUser: null, storageMode: "local" });
    const localData = await getLocalRepository().getState();
    set({ state: localData });
    get().showToast("ออกจากระบบแล้ว (สลับกลับโหมดในเครื่อง)", "info");
  },

  updateProfile: async (payload) => {
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { user?: SessionUser; error?: string };
    if (!res.ok || !data.user) {
      throw new Error(data.error ?? "อัปเดตโปรไฟล์ไม่สำเร็จ");
    }
    set({ authUser: data.user });
    get().showToast("อัปเดตข้อมูลผู้ใช้เรียบร้อย", "success");
  },

  migrateToCloud: async (jsonOverride) => {
    let candidate: SalaryFlowState;
    if (jsonOverride && jsonOverride.trim().length > 0) {
      let raw: unknown;
      try {
        raw = JSON.parse(jsonOverride);
      } catch {
        throw new Error("ไฟล์ JSON ไม่ถูกต้อง (Invalid JSON syntax)");
      }
      const parsed = SalaryFlowStateSchema.safeParse(raw);
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        throw new Error(
          `โครงสร้างข้อมูลไม่ตรงตาม Schema: ${first?.path.join(".") ?? ""} ${first?.message ?? ""}`.trim()
        );
      }
      candidate = parsed.data;
    } else {
      candidate = await getLocalRepository().getState();
    }

    const res = await fetch("/api/migrate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(candidate),
    });

    const payload = (await res.json()) as {
      ok?: boolean;
      summary?: MigrationSummary;
      state?: SalaryFlowState;
      error?: string;
    };

    if (!res.ok || !payload.ok || !payload.summary || !payload.state) {
      throw new Error(payload.error ?? "ย้ายข้อมูลขึ้นคลาวด์ไม่สำเร็จ");
    }

    set({
      state: payload.state,
      storageMode: "cloud",
    });
    get().showToast("ย้ายข้อมูลขึ้นระบบคลาวด์สำเร็จ!", "success");
    return payload.summary;
  },

  showToast: (message, kind = "success") => {
    const id = Date.now();
    set({ toast: { id, message, kind } });
    setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3200);
  },

  clearToast: () => set({ toast: null }),
}));
