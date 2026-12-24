"use client";

import * as React from "react";
import {
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Upload,
} from "lucide-react";
import { computeMonthFlow } from "@/lib/engine";
import {
  ACCOUNT_TYPE_META,
  CATEGORY_META,
  type Account,
  type AccountType,
  type SalaryFlowState,
} from "@/lib/types";
import { downloadTextFile, escapeCsvCell, generateUUID } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label, Sheet, SheetContent, Switch } from "@/components/ui/sheet";
import { CloudSyncPanel } from "@/components/CloudSyncPanel";

interface AccountsBackupViewProps {
  state: SalaryFlowState;
  onUpsertAccount: (account: Account) => Promise<void>;
  onExportJson: () => Promise<string>;
  onImportJson: (json: string) => Promise<void>;
  onResetSeed: () => Promise<void>;
  onNotify: (msg: string, kind?: "success" | "error" | "info") => void;
}

const ACCOUNT_TYPES = Object.keys(ACCOUNT_TYPE_META) as AccountType[];
const COLOR_PRESETS = ["#133e63", "#1b7fb3", "#1c72a3", "#b55d78", "#583c59", "#4a647c"];

export function AccountsBackupView({
  state,
  onUpsertAccount,
  onExportJson,
  onImportJson,
  onResetSeed,
  onNotify,
}: AccountsBackupViewProps) {
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Account | null>(null);
  const [jsonPaste, setJsonPaste] = React.useState("");
  const [importError, setImportError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [draft, setDraft] = React.useState<Account>({
    id: "",
    name: "",
    bank: "",
    accountNumber: "",
    type: "savings",
    color: "#1b7fb3",
    note: "",
    isDefaultTransfer: true,
    sortOrder: 0,
  });

  function openNew() {
    setEditing(null);
    setDraft({
      id: generateUUID(),
      name: "",
      bank: "",
      accountNumber: "",
      type: "savings",
      color: "#1b7fb3",
      note: "",
      isDefaultTransfer: true,
      sortOrder: state.accounts.length,
    });
    setDrawerOpen(true);
  }

  function openEdit(acc: Account) {
    setEditing(acc);
    setDraft(structuredClone(acc));
    setDrawerOpen(true);
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) return;
    await onUpsertAccount({ ...draft, name: draft.name.trim() });
    setDrawerOpen(false);
  }

  async function handleExportJsonClick() {
    const json = await onExportJson();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`salaryflow-backup-${stamp}.json`, json, "application/json;charset=utf-8");
    onNotify("ส่งออกไฟล์ JSON สำเร็จ", "success");
  }

  async function handleImportJsonText(raw: string) {
    setImportError(null);
    if (!raw.trim()) {
      setImportError("กรุณาเลือกไฟล์หรือวางข้อมูล JSON ก่อนนำเข้า");
      return;
    }
    setBusy(true);
    try {
      await onImportJson(raw);
      setJsonPaste("");
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "นำเข้าข้อมูลไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await handleImportJsonText(text);
    e.target.value = "";
  }

  function handleExportBudgetCsv() {
    const header = [
      "yearMonth",
      "itemId",
      "name",
      "group",
      "formulaType",
      "computedAmount",
      "classification",
      "accountName",
      "enabled",
      "isTransferred",
      "note",
    ];
    const accMap = new Map(state.accounts.map((a) => [a.id, a.name]));
    const rows: string[] = [header.join(",")];
    for (const month of state.months) {
      const mItems = state.budgetItems.filter((i) => i.monthId === month.id);
      const calc = computeMonthFlow(month, mItems);
      for (const entry of calc.items) {
        rows.push(
          [
            month.yearMonth,
            entry.item.id,
            entry.item.name,
            CATEGORY_META[entry.item.group].label,
            entry.item.formulaType,
            entry.amount,
            entry.classification,
            entry.item.accountId ? accMap.get(entry.item.accountId) ?? "" : "",
            entry.item.enabled,
            entry.item.isTransferred,
            entry.item.note,
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
    }
    downloadTextFile(
      `salaryflow-budget-${new Date().toISOString().slice(0, 10)}.csv`,
      `\uFEFF${rows.join("\n")}`,
      "text/csv;charset=utf-8"
    );
    onNotify("ส่งออก CSV แผนงบประมาณแล้ว", "success");
  }

  function handleExportTransactionsCsv() {
    const header = ["id", "date", "yearMonth", "type", "title", "group", "amount", "accountName", "note"];
    const accMap = new Map(state.accounts.map((a) => [a.id, a.name]));
    const rows: string[] = [header.join(",")];
    for (const tx of state.transactions) {
      rows.push(
        [
          tx.id,
          tx.date,
          tx.yearMonth,
          tx.type,
          tx.title,
          CATEGORY_META[tx.group].label,
          tx.amount,
          tx.accountId ? accMap.get(tx.accountId) ?? "" : "",
          tx.note,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
    downloadTextFile(
      `salaryflow-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
      `\uFEFF${rows.join("\n")}`,
      "text/csv;charset=utf-8"
    );
    onNotify("ส่งออก CSV บันทึกรายรับ-จ่ายจริงแล้ว", "success");
  }

  async function handleReset() {
    if (typeof window !== "undefined") {
      const ok = window.confirm(
        "ต้องการรีเซ็ตข้อมูลทั้งหมดกลับเป็นชุดตัวอย่าง 12 เดือนใช่หรือไม่?"
      );
      if (!ok) return;
    }
    await onResetSeed();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#162433]">บัญชี & สำรองข้อมูล (CSV/JSON)</h1>
          <p className="text-xs text-[#526477]">
            ทุก Entity ใช้ UUID พร้อมสำหรับย้ายเข้า Postgres ใน Phase 2 ผ่าน JSON Export/Import
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          เพิ่มบัญชี
        </Button>
      </div>

      {/* Phase 2 Cloud Sync & One-Time Migration */}
      <CloudSyncPanel />

      {/* Backup & Export panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#1b7fb3]" />
              <h2 className="text-sm font-semibold text-[#162433]">สำรองข้อมูล & ย้ายฐานข้อมูล (JSON)</h2>
            </div>
            <Badge variant="default">Phase 1 · Local-First</Badge>
          </div>
          <p className="text-xs text-[#526477]">
            ข้อมูลทั้งหมดถูกเก็บผ่าน <code className="font-mono text-[11px] bg-[#e1e8ef] px-1 rounded-[2px]">BudgetRepository</code>{" "}
            (LocalBudgetRepository + Zod validation) สามารถส่งออกหรือนำเข้าเป็น JSON ได้ทันที
          </p>

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void handleExportJsonClick()}>
              <Download className="h-4 w-4" />
              Export JSON
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              <Upload className="h-4 w-4" />
              Import JSON File
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#d2dbe3]">
            <Label htmlFor="json-paste">หรือวาง JSON เพื่อนำเข้า (Validate ด้วย Zod)</Label>
            <Textarea
              id="json-paste"
              value={jsonPaste}
              onChange={(e) => {
                setJsonPaste(e.target.value);
                setImportError(null);
              }}
              placeholder='{"schemaVersion":1, ...}'
              className="font-mono text-[11px] min-h-[84px]"
            />
            {importError && (
              <p className="rounded-[3px] border border-[#b55d78]/40 bg-[#f5e6eb] px-2.5 py-1.5 text-xs text-[#8e4159]">
                {importError}
              </p>
            )}
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !jsonPaste.trim()}
                onClick={() => void handleImportJsonText(jsonPaste)}
              >
                <Upload className="h-3.5 w-3.5" />
                นำเข้าจากข้อความ
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#b55d78]" />
              <h2 className="text-sm font-semibold text-[#162433]">ส่งออกรายงาน CSV & สถานะข้อมูล</h2>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-[4px] border border-[#d8e0e8] bg-[#e9eef3] p-2.5">
                <p className="text-[#526477]">เดือนที่วางแผน</p>
                <p className="text-lg font-bold tabular-nums text-[#133e63]">{state.months.length}</p>
              </div>
              <div className="rounded-[4px] border border-[#d8e0e8] bg-[#e9eef3] p-2.5">
                <p className="text-[#526477]">รายการจัดสรร</p>
                <p className="text-lg font-bold tabular-nums text-[#133e63]">{state.budgetItems.length}</p>
              </div>
              <div className="rounded-[4px] border border-[#d8e0e8] bg-[#e9eef3] p-2.5">
                <p className="text-[#526477]">บันทึกจริง</p>
                <p className="text-lg font-bold tabular-nums text-[#1b7fb3]">{state.transactions.length}</p>
              </div>
              <div className="rounded-[4px] border border-[#d8e0e8] bg-[#e9eef3] p-2.5">
                <p className="text-[#526477]">บัญชีปลายทาง</p>
                <p className="text-lg font-bold tabular-nums text-[#583c59]">{state.accounts.length}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={handleExportBudgetCsv}>
                <Download className="h-4 w-4" />
                Export Budget CSV
              </Button>
              <Button variant="secondary" onClick={handleExportTransactionsCsv}>
                <Download className="h-4 w-4" />
                Export Ledger CSV
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#d2dbe3] pt-3">
            <span className="text-[11px] text-[#64778a]">
              อัปเดตล่าสุด: {new Date(state.updatedAt).toLocaleString("th-TH")}
            </span>
            <Button size="sm" variant="destructive" onClick={() => void handleReset()}>
              <RotateCcw className="h-3.5 w-3.5" />
              รีเซ็ตข้อมูลตัวอย่าง
            </Button>
          </div>
        </Card>
      </div>

      {/* Accounts grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {state.accounts.map((acc) => (
          <Card
            key={acc.id}
            className="p-4 space-y-2.5"
            style={{ borderTop: `3px solid ${acc.color}` }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#162433] truncate">{acc.name}</h3>
                <p className="text-xs text-[#526477]">
                  {acc.bank} · <span className="font-mono">{acc.accountNumber || "—"}</span>
                </p>
              </div>
              <Button size="icon" variant="ghost" onClick={() => openEdit(acc)} aria-label="แก้ไขบัญชี">
                <Edit3 className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="muted">{ACCOUNT_TYPE_META[acc.type].label}</Badge>
              {acc.isDefaultTransfer && <Badge variant="default">บัญชีโอนหลัก</Badge>}
            </div>
            {acc.note && <p className="text-xs text-[#526477]">{acc.note}</p>}
            <p className="font-mono text-[10px] text-[#8ea0b2] truncate" title={acc.id}>
              UUID: {acc.id}
            </p>
          </Card>
        ))}
      </div>

      {/* Account Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          title={editing ? "แก้ไขบัญชี" : "เพิ่มบัญชีใหม่"}
          description="ใช้ UUID สำหรับรองรับการย้ายฐานข้อมูล Phase 2"
        >
          <form onSubmit={handleSaveAccount} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="acc-name">ชื่อบัญชี</Label>
              <Input
                id="acc-name"
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="เช่น Kept ออมฉุกเฉิน"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="acc-bank">ธนาคาร / ผู้ให้บริการ</Label>
                <Input
                  id="acc-bank"
                  value={draft.bank}
                  onChange={(e) => setDraft({ ...draft, bank: e.target.value })}
                  placeholder="KBANK / SCB / KTC"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-num">เลขบัญชี</Label>
                <Input
                  id="acc-num"
                  value={draft.accountNumber}
                  onChange={(e) => setDraft({ ...draft, accountNumber: e.target.value })}
                  placeholder="xxx-x-xxxxx-x"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acc-type">ประเภทบัญชี</Label>
              <Select
                id="acc-type"
                value={draft.type}
                onChange={(e) => setDraft({ ...draft, type: e.target.value as AccountType })}
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ACCOUNT_TYPE_META[t].label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>สีประจำบัญชี</Label>
              <div className="flex items-center gap-2">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDraft({ ...draft, color: c })}
                    className="h-7 w-7 rounded-[4px] border-2 cursor-pointer transition-transform"
                    style={{
                      backgroundColor: c,
                      borderColor: draft.color === c ? "#162433" : "transparent",
                    }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between rounded-[4px] border border-[#d2dbe3] bg-white p-3">
              <div>
                <p className="text-xs font-medium text-[#162433]">ใช้เป็นบัญชีโอนหลัก</p>
                <p className="text-[11px] text-[#526477]">เลือกอัตโนมัติเมื่อสร้างรายการใหม่</p>
              </div>
              <Switch
                checked={draft.isDefaultTransfer}
                onCheckedChange={(checked) =>
                  setDraft({ ...draft, isDefaultTransfer: checked })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acc-note">หมายเหตุ</Label>
              <Textarea
                id="acc-note"
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#d2dbe3]">
              <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                ยกเลิก
              </Button>
              <Button type="submit">บันทึกบัญชี</Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
