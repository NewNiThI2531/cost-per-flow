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

const toggleSyncQueue = new Map<string, Promise<void>>();
const toggleSeq = new Map<string, number>();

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
    const prev = get().state;
    if (!prev) return;
    // Optimistic update (0ms UI feedback, 1 round-trip instead of 2)
    const idx = prev.months.findIndex(
      (m) => m.id === month.id || m.yearMonth === month.yearMonth
    );
    const nextMonths = [...prev.months];
    if (idx >= 0) nextMonths[idx] = month;
    else {
      nextMonths.push(month);
      nextMonths.sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));
    }
    set({ state: { ...prev, months: nextMonths, activeYearMonth: month.yearMonth } });
    try {
      await activeRepo(get().storageMode).saveMonth(month);
      get().showToast("บันทึกแผนเดือนนี้เรียบร้อย", "success");
    } catch (err) {
      set({ state: prev });
      get().showToast(err instanceof Error ? err.message : "บันทึกแผนไม่สำเร็จ", "error");
    }
  },

  upsertBudgetItem: async (item) => {
    const prev = get().state;
    if (!prev) return;
    const idx = prev.budgetItems.findIndex((i) => i.id === item.id);
    const nextItems = [...prev.budgetItems];
    if (idx >= 0) nextItems[idx] = item;
    else nextItems.push(item);
    set({ state: { ...prev, budgetItems: nextItems } });
    try {
      await activeRepo(get().storageMode).upsertBudgetItem(item);
      get().showToast(`บันทึก "${item.name}" แล้ว`, "success");
    } catch (err) {
      set({ state: prev });
      get().showToast(err instanceof Error ? err.message : "บันทึกรายการไม่สำเร็จ", "error");
    }
  },

  deleteBudgetItem: async (itemId) => {
    const prev = get().state;
    if (!prev) return;
    set({
      state: {
        ...prev,
        budgetItems: prev.budgetItems.filter((i) => i.id !== itemId),
        transactions: prev.transactions.map((t) =>
          t.budgetItemId === itemId ? { ...t, budgetItemId: null } : t
        ),
      },
    });
    try {
      await activeRepo(get().storageMode).deleteBudgetItem(itemId);
      get().showToast("ลบรายการเรียบร้อย", "info");
    } catch (err) {
      set({ state: prev });
      get().showToast(err instanceof Error ? err.message : "ลบรายการไม่สำเร็จ", "error");
    }
  },

  toggleItemTransferred: async (itemId) => {
    const { state, storageMode } = get();
    if (!state) return;
    const found = state.budgetItems.find((i) => i.id === itemId);
    if (!found) return;

    const nextTransferred = !found.isTransferred;
    const nextTransferredAt = nextTransferred ? new Date().toISOString() : null;
    const previousItem = found;
    const seq = (toggleSeq.get(itemId) ?? 0) + 1;
    toggleSeq.set(itemId, seq);

    // 1. Update UI INSTANTLY (0ms)
    set({
      state: {
        ...state,
        budgetItems: state.budgetItems.map((i) =>
          i.id === itemId
            ? { ...i, isTransferred: nextTransferred, transferredAt: nextTransferredAt }
            : i
        ),
      },
    });

    // 2. Serialize per-item network sync so rapid double-clicks never race out-of-order
    const prevTask = toggleSyncQueue.get(itemId) ?? Promise.resolve();
    const syncTask = prevTask
      .catch(() => {})
      .then(async () => {
        if (storageMode === "cloud") {
          const res = await fetch("/api/budget-items", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: itemId, isTransferred: nextTransferred }),
          });
          if (!res.ok) {
            throw new Error("อัปเดตสถานะโอนไม่สำเร็จ");
          }
        } else {
          await getLocalRepository().upsertBudgetItem({
            ...found,
            isTransferred: nextTransferred,
            transferredAt: nextTransferredAt,
          });
        }
      });

    toggleSyncQueue.set(itemId, syncTask);

    try {
      await syncTask;
    } catch (err) {
      // Roll back only if this is still the latest click for this item
      if (toggleSeq.get(itemId) === seq) {
        const current = get().state;
        if (current) {
          set({
            state: {
              ...current,
              budgetItems: current.budgetItems.map((i) =>
                i.id === itemId ? previousItem : i
              ),
            },
          });
        }
        get().showToast(err instanceof Error ? err.message : "อัปเดตสถานะโอนไม่สำเร็จ", "error");
      }
    }
  },

  upsertTransaction: async (tx) => {
    const prev = get().state;
    if (!prev) return;
    const idx = prev.transactions.findIndex((t) => t.id === tx.id);
    const nextTxs = [...prev.transactions];
    if (idx >= 0) nextTxs[idx] = tx;
    else nextTxs.push(tx);
    nextTxs.sort((a, b) => b.date.localeCompare(a.date));
    set({ state: { ...prev, transactions: nextTxs } });
    try {
      await activeRepo(get().storageMode).upsertTransaction(tx);
      get().showToast(`บันทึกรายการ "${tx.title}" แล้ว`, "success");
    } catch (err) {
      set({ state: prev });
      get().showToast(err instanceof Error ? err.message : "บันทึกรายการไม่สำเร็จ", "error");
    }
  },

  deleteTransaction: async (txId) => {
    const prev = get().state;
    if (!prev) return;
    set({
      state: {
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
      },
    });
    try {
      await activeRepo(get().storageMode).deleteTransaction(txId);
      get().showToast("ลบรายการบันทึกจริงแล้ว", "info");
    } catch (err) {
      set({ state: prev });
      get().showToast(err instanceof Error ? err.message : "ลบรายการไม่สำเร็จ", "error");
    }
  },

  upsertAccount: async (account) => {
    const prev = get().state;
    if (!prev) return;
    const idx = prev.accounts.findIndex((a) => a.id === account.id);
    const nextAccs = [...prev.accounts];
    if (idx >= 0) nextAccs[idx] = account;
    else {
      nextAccs.push(account);
      nextAccs.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    set({ state: { ...prev, accounts: nextAccs } });
    try {
      await activeRepo(get().storageMode).upsertAccount(account);
      get().showToast(`บันทึกบัญชี "${account.name}" แล้ว`, "success");
    } catch (err) {
      set({ state: prev });
      get().showToast(err instanceof Error ? err.message : "บันทึกบัญชีไม่สำเร็จ", "error");
    }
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
