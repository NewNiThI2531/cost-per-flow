"use client";

import * as React from "react";
import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isWeekend,
  startOfMonth,
} from "date-fns";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { expandScheduleDatesForMonth } from "@/lib/engine";
import type { DateRange, ScheduleKind } from "@/lib/types";
import { cn, formatTHB, generateUUID } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ScheduleCalendarProps {
  yearMonth: string;
  kind: ScheduleKind;
  rate: number;
  extra: number;
  includeWeekends: boolean;
  ranges: DateRange[];
  onChangeRanges: (ranges: DateRange[]) => void;
  compact?: boolean;
}

const WEEKDAY_LABELS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export function ScheduleCalendar({
  yearMonth,
  kind,
  rate,
  extra,
  includeWeekends,
  ranges,
  onChangeRanges,
  compact = false,
}: ScheduleCalendarProps) {
  const [rangeStart, setRangeStart] = React.useState<string | null>(null);
  const [labelInput, setLabelInput] = React.useState<string>("");

  const [yStr, mStr] = yearMonth.split("-");
  const year = Number(yStr) || 2026;
  const monthIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  const mStart = startOfMonth(new Date(year, monthIdx, 1));
  const mEnd = endOfMonth(mStart);
  const allDays = eachDayOfInterval({ start: mStart, end: mEnd });
  const leadingBlanks = getDay(mStart);

  const effectiveIncludeWeekends = kind === "trip" ? true : includeWeekends;
  const expanded = React.useMemo(
    () => expandScheduleDatesForMonth(ranges, yearMonth, rate, effectiveIncludeWeekends),
    [ranges, yearMonth, rate, effectiveIncludeWeekends]
  );
  const activeSet = React.useMemo(() => new Set(expanded.dates), [expanded.dates]);
  const totalAmount = Math.max(0, expanded.totalFromRates + (extra || 0));

  const isTrip = kind === "trip";

  function handleDayClick(iso: string) {
    if (!rangeStart) {
      setRangeStart(iso);
      return;
    }
    const start = rangeStart <= iso ? rangeStart : iso;
    const end = rangeStart <= iso ? iso : rangeStart;
    const newRange: DateRange = {
      id: generateUUID(),
      startDate: start,
      endDate: end,
      label: labelInput.trim() || (isTrip ? "ทริป" : "ช่วงอาหาร"),
    };
    onChangeRanges([...ranges, newRange]);
    setRangeStart(null);
    setLabelInput("");
  }

  function handleQuickWorkdays() {
    onChangeRanges([
      {
        id: generateUUID(),
        startDate: format(mStart, "yyyy-MM-dd"),
        endDate: format(mEnd, "yyyy-MM-dd"),
        label: "วันทำงานทั้งเดือน",
      },
    ]);
    setRangeStart(null);
  }

  function handleRemoveRange(id: string) {
    onChangeRanges(ranges.filter((r) => r.id !== id));
  }

  return (
    <div className="rounded-[6px] border border-[#cdd7e1] bg-white p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#162433]">
          <CalendarDays className={cn("h-3.5 w-3.5", isTrip ? "text-[#b55d78]" : "text-[#1b7fb3]")} />
          <span>{isTrip ? "ปฏิทินทริป / วันหยุด" : "ปฏิทินค่าอาหาร"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {!isTrip && (
            <Button type="button" size="sm" variant="secondary" onClick={handleQuickWorkdays}>
              เลือกทั้งเดือน
            </Button>
          )}
          {ranges.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                onChangeRanges([]);
                setRangeStart(null);
              }}
            >
              ล้างทั้งหมด
            </Button>
          )}
        </div>
      </div>

      {/* Hint / Label input */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={labelInput}
          onChange={(e) => setLabelInput(e.target.value)}
          placeholder={isTrip ? "ชื่อช่วงทริป (เช่น เขาใหญ่)" : "ชื่อช่วง (เช่น สัปดาห์ออฟฟิศ)"}
          className="h-8 text-xs flex-1 min-w-[140px]"
        />
        <span className="text-[11px] text-[#526477]">
          {rangeStart
            ? `เริ่ม ${rangeStart.slice(8)} — คลิกวันสิ้นสุด`
            : "คลิกวันเริ่ม แล้วคลิกวันสิ้นสุด"}
        </span>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_LABELS.map((w, idx) => (
          <div
            key={w}
            className={cn(
              "text-[10px] font-semibold py-0.5",
              idx === 0 || idx === 6 ? "text-[#b55d78]" : "text-[#526477]"
            )}
          >
            {w}
          </div>
        ))}

        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div key={`blank-${i}`} />
        ))}

        {allDays.map((day) => {
          const iso = format(day, "yyyy-MM-dd");
          const weekend = isWeekend(day);
          const isSelected = activeSet.has(iso);
          const isStart = rangeStart === iso;
          const skippedWeekend = weekend && !effectiveIncludeWeekends;

          return (
            <button
              key={iso}
              type="button"
              onClick={() => handleDayClick(iso)}
              className={cn(
                "rounded-[3px] border text-xs font-medium tabular-nums transition-colors cursor-pointer flex items-center justify-center",
                compact ? "h-7" : "h-8",
                isStart
                  ? isTrip
                    ? "bg-[#b55d78] text-white border-[#8e4159] ring-2 ring-[#b55d78]/35"
                    : "bg-[#1b7fb3] text-white border-[#135c82] ring-2 ring-[#1b7fb3]/35"
                  : isSelected
                    ? isTrip
                      ? "bg-[#b55d78]/90 text-white border-[#9c4c65]"
                      : "bg-[#1b7fb3]/90 text-white border-[#166b96]"
                    : skippedWeekend
                      ? "bg-[#f4f6f8] text-[#9aa9b8] border-[#e2e8ee] hover:border-[#b55d78]/40"
                      : "bg-[#e9eef3] text-[#162433] border-[#d3dce5] hover:border-[#1b7fb3]"
              )}
              title={`${iso}${skippedWeekend ? " (ข้ามวันหยุดสุดสัปดาห์)" : ""}`}
            >
              {format(day, "d")}
            </button>
          );
        })}
      </div>

      {/* Selected ranges list */}
      {ranges.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-[#e2e8ee]">
          {ranges.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 rounded-[3px] bg-[#e9eef3] px-2 py-1 text-xs"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Plus className={cn("h-3 w-3 shrink-0", isTrip ? "text-[#b55d78]" : "text-[#1b7fb3]")} />
                <span className="font-medium truncate">{r.label || (isTrip ? "ทริป" : "ช่วงวัน")}</span>
                <span className="text-[11px] text-[#526477] tabular-nums shrink-0">
                  {r.startDate.slice(5)} → {r.endDate.slice(5)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveRange(r.id)}
                className="text-[#6c7f92] hover:text-[#b55d78] cursor-pointer p-0.5"
                aria-label="ลบช่วงวัน"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Summary footer */}
      <div className="flex items-center justify-between rounded-[4px] bg-[#e9eef3] px-2.5 py-2 text-xs">
        <span className="text-[#415569]">
          รวม <strong className="text-[#162433] tabular-nums">{expanded.dates.length}</strong> วัน ×{" "}
          <span className="tabular-nums">{formatTHB(rate)}</span>
          {extra > 0 ? ` + ${formatTHB(extra)}` : ""}
        </span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            isTrip ? "text-[#8e4159]" : "text-[#133e63]"
          )}
        >
          {formatTHB(totalAmount)}
        </span>
      </div>
    </div>
  );
}
