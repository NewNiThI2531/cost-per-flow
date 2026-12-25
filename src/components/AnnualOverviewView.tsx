"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ShieldCheck, AlertTriangle } from "lucide-react";
import { computeMonthFlow } from "@/lib/engine";
import { CATEGORY_META, type BudgetItem, type CategoryGroup, type MonthPlan } from "@/lib/types";
import { cn, formatMonthLabel, formatTHB } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/badge";

interface AnnualOverviewViewProps {
  months: MonthPlan[];
  budgetItems: BudgetItem[];
  activeYearMonth: string;
  onSelectMonth: (yearMonth: string) => void;
}

const GROUPS = (Object.keys(CATEGORY_META) as CategoryGroup[]).sort(
  (a, b) => CATEGORY_META[a].order - CATEGORY_META[b].order
);

export function AnnualOverviewView({
  months,
  budgetItems,
  activeYearMonth,
  onSelectMonth,
}: AnnualOverviewViewProps) {
  const yearly = React.useMemo(() => {
    const rows = months
      .slice()
      .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth))
      .map((m) => {
        const items = budgetItems.filter((i) => i.monthId === m.id);
        const calc = computeMonthFlow(m, items);
        const installmentCount = items.filter((i) => Boolean(i.installment) && i.enabled).length;
        return {
          month: m,
          calc,
          label: formatMonthLabel(m.yearMonth, "short"),
          deductions: calc.pvd + calc.ssoDeducted + calc.otherDeductedAtSource,
          installmentCount,
        };
      });

    let totalGross = 0;
    let totalPvd = 0;
    let totalSso = 0;
    let totalOtherSource = 0;
    let totalTransfers = 0;
    let totalNet = 0;
    const catTotals = new Map<CategoryGroup, number>();
    for (const g of GROUPS) catTotals.set(g, 0);

    for (const r of rows) {
      totalGross += r.calc.grossIncome;
      totalPvd += r.calc.pvd;
      totalSso += r.calc.ssoDeducted;
      totalOtherSource += r.calc.otherDeductedAtSource;
      totalTransfers += r.calc.transfers;
      totalNet += r.calc.net;
      for (const g of GROUPS) {
        catTotals.set(g, (catTotals.get(g) ?? 0) + r.calc.groupTotals[g].total);
      }
    }

    const chartData = rows.map((r) => ({
      name: r.label,
      yearMonth: r.month.yearMonth,
      โอนจัดสรร: r.calc.transfers,
      หักก่อนเข้า: r.deductions,
      คงเหลือสุทธิ: r.calc.net,
    }));

    const categoryData = GROUPS.map((g) => ({
      name: CATEGORY_META[g].label,
      ยอดทั้งปี: catTotals.get(g) ?? 0,
      fill: CATEGORY_META[g].accent,
    }));

    return {
      rows,
      chartData,
      categoryData,
      totalGross,
      totalPvd,
      totalSso,
      totalOtherSource,
      totalTransfers,
      totalNet,
      allValid: rows.every((r) => r.calc.invariantValid),
    };
  }, [months, budgetItems]);

  const displayYear = months[0]?.yearMonth.slice(0, 4) ?? "2027";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#162433]">
            ภาพรวมทั้งปี 12 เดือน ({displayYear})
          </h1>
          <p className="text-xs text-[#526477]">
            สรุปกระแสเงินสด PVD ประกันสังคม ยอดโอน และคงเหลือสุทธิทุกเดือน คลิกเดือนเพื่อเปิดดูรายละเอียด
          </p>
        </div>
        <Badge variant={yearly.allValid ? "success" : "warning"}>
          {yearly.allValid ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5" /> สมดุลครบทั้ง 12 เดือน
            </>
          ) : (
            <>
              <AlertTriangle className="h-3.5 w-3.5" /> พบส่วนต่างบางเดือน
            </>
          )}
        </Badge>
      </div>

      {/* Annual KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-3.5 border-l-4 border-l-[#133e63]">
          <p className="text-[11px] font-medium text-[#526477]">รายได้รวมทั้งปี</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#133e63]">
            {formatTHB(yearly.totalGross)}
          </p>
          <p className="text-[11px] text-[#64778a] tabular-nums">
            เฉลี่ย {formatTHB(yearly.totalGross / Math.max(1, yearly.rows.length))}/เดือน
          </p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-[#583c59]">
          <p className="text-[11px] font-medium text-[#526477]">PVD + SSO + ภาษี</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#583c59]">
            {formatTHB(yearly.totalPvd + yearly.totalSso + yearly.totalOtherSource)}
          </p>
          <p className="text-[11px] text-[#64778a] tabular-nums">
            PVD {formatTHB(yearly.totalPvd)} · SSO {formatTHB(yearly.totalSso)}
          </p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-[#1b7fb3]">
          <p className="text-[11px] font-medium text-[#526477]">โอนจัดสรรรวมทั้งปี</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#1b7fb3]">
            {formatTHB(yearly.totalTransfers)}
          </p>
          <p className="text-[11px] text-[#64778a] tabular-nums">
            {((yearly.totalTransfers / Math.max(1, yearly.totalGross)) * 100).toFixed(1)}% ของรายได้รวม
          </p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-[#1b634b]">
          <p className="text-[11px] font-medium text-[#526477]">คงเหลือสุทธิทั้งปี</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#1b634b]">
            {formatTHB(yearly.totalNet)}
          </p>
          <p className="text-[11px] text-[#64778a] tabular-nums">
            {((yearly.totalNet / Math.max(1, yearly.totalGross)) * 100).toFixed(1)}% ของรายได้รวม
          </p>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="p-4 xl:col-span-8">
          <h2 className="text-sm font-semibold text-[#162433] mb-3">
            การจัดสรรกระแสเงินสดรายเดือน (Stacked Bar)
          </h2>
          <div className="h-[240px] sm:h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearly.chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d5dee7" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#415569" }} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#415569" }}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: number) => formatTHB(value)}
                  contentStyle={{
                    borderRadius: "4px",
                    borderColor: "#c8d3de",
                    fontSize: "12px",
                    backgroundColor: "#ffffff",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="หักก่อนเข้า" stackId="a" fill="#583c59" />
                <Bar dataKey="โอนจัดสรร" stackId="a" fill="#1b7fb3" />
                <Bar dataKey="คงเหลือสุทธิ" stackId="a" fill="#b55d78" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 xl:col-span-4">
          <h2 className="text-sm font-semibold text-[#162433] mb-3">
            ยอดรวมทั้งปีแยกตามหมวดหมู่
          </h2>
          <div className="space-y-2.5">
            {yearly.categoryData.map((row) => {
              const maxVal = Math.max(...yearly.categoryData.map((d) => d.ยอดทั้งปี), 1);
              const pct = (row.ยอดทั้งปี / maxVal) * 100;
              return (
                <div key={row.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#162433] truncate pr-2">{row.name}</span>
                    <span className="tabular-nums font-semibold text-[#32465a] shrink-0">
                      {formatTHB(row.ยอดทั้งปี)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-[2px] bg-[#dfe6ee] overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: row.fill }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* 12-Month Matrix: Mobile Cards (< md) + Tablet/Desktop Table (md+) */}
      <Card className="overflow-hidden">
        <div className="border-b border-[#d2dbe3] bg-white px-4 py-2.5 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#162433]">ตารางสรุปทั้ง 12 เดือน</h2>
          <span className="text-[11px] text-[#526477] hidden sm:inline">
            คลิกแถวเพื่อสลับไปยังแผนรายเดือน
          </span>
        </div>

        {/* Mobile Month Cards (iPhone 13 & Samsung S26 FE) */}
        <div className="md:hidden divide-y divide-[#dde4ec] bg-[#f1f4f7]">
          {yearly.rows.map((r) => {
            const isActive = r.month.yearMonth === activeYearMonth;
            return (
              <button
                key={r.month.id}
                type="button"
                onClick={() => onSelectMonth(r.month.yearMonth)}
                className={cn(
                  "w-full text-left px-3.5 py-3 space-y-2 transition-colors active:bg-white cursor-pointer",
                  isActive && "bg-[#e1f0f8]/80"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm font-semibold text-[#162433] truncate">
                      {formatMonthLabel(r.month.yearMonth, "long")}
                    </span>
                    {r.month.extraIncome > 0 && <Badge variant="rose">+เสริม</Badge>}
                    {r.installmentCount > 0 && (
                      <Badge variant="warning">ผ่อน {r.installmentCount}</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold tabular-nums text-[#133e63]">
                      {formatTHB(r.calc.net)}
                    </span>
                    {r.calc.invariantValid ? (
                      <ShieldCheck className="h-4 w-4 text-[#1b634b]" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-[#b55d78]" />
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                  <div className="rounded-[4px] bg-white/80 px-2 py-1 border border-[#dde4ec]">
                    <p className="text-[10px] text-[#64778a]">รายได้รวม</p>
                    <p className="font-semibold text-[#162433]">{formatTHB(r.calc.grossIncome)}</p>
                  </div>
                  <div className="rounded-[4px] bg-white/80 px-2 py-1 border border-[#dde4ec]">
                    <p className="text-[10px] text-[#64778a]">หักก่อนเข้า</p>
                    <p className="font-semibold text-[#583c59]">{formatTHB(r.deductions)}</p>
                  </div>
                  <div className="rounded-[4px] bg-white/80 px-2 py-1 border border-[#dde4ec]">
                    <p className="text-[10px] text-[#64778a]">โอนจัดสรร</p>
                    <p className="font-semibold text-[#1b7fb3]">{formatTHB(r.calc.transfers)}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#e9eef3] text-left text-[11px] font-semibold text-[#526477] border-b border-[#d2dbe3]">
              <tr>
                <th className="px-3.5 py-2.5">เดือน</th>
                <th className="px-3 py-2.5 text-right">รายได้รวม</th>
                <th className="px-3 py-2.5 text-right">PVD</th>
                <th className="px-3 py-2.5 text-right">SSO</th>
                <th className="px-3 py-2.5 text-right">หัก ณ ที่จ่าย</th>
                <th className="px-3 py-2.5 text-right">โอนจัดสรร</th>
                <th className="px-3 py-2.5 text-right">คงเหลือสุทธิ</th>
                <th className="px-3 py-2.5 text-center">ผ่อนชำระ</th>
                <th className="px-3 py-2.5 text-center">สมดุล</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dde4ec] bg-[#f1f4f7]">
              {yearly.rows.map((r) => {
                const isActive = r.month.yearMonth === activeYearMonth;
                return (
                  <tr
                    key={r.month.id}
                    onClick={() => onSelectMonth(r.month.yearMonth)}
                    className={cn(
                      "cursor-pointer transition-colors hover:bg-white",
                      isActive && "bg-[#e1f0f8]/80"
                    )}
                  >
                    <td className="px-3.5 py-2 font-semibold text-[#162433] whitespace-nowrap">
                      {formatMonthLabel(r.month.yearMonth, "long")}
                      {r.month.extraIncome > 0 && (
                        <Badge variant="rose" className="ml-1.5">+เสริม</Badge>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatTHB(r.calc.grossIncome)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-[#583c59]">{formatTHB(r.calc.pvd)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-[#583c59]">{formatTHB(r.calc.ssoDeducted)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-[#8e4159]">
                      {formatTHB(r.calc.otherDeductedAtSource)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium text-[#1b7fb3]">
                      {formatTHB(r.calc.transfers)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-bold text-[#133e63]">
                      {formatTHB(r.calc.net)}
                    </td>
                    <td className="px-3 py-2 text-center tabular-nums">
                      {r.installmentCount > 0 ? (
                        <Badge variant="warning">{r.installmentCount} รายการ</Badge>
                      ) : (
                        <span className="text-[#8ea0b2]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {r.calc.invariantValid ? (
                        <ShieldCheck className="h-4 w-4 text-[#1b634b] inline" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-[#b55d78] inline" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
