"use client";

import { useState } from "react";
import { iso, today } from "@/lib/format";
import { Input, Select } from "./ui";

export type Preset = "this_month" | "last_month" | "this_quarter" | "last_quarter" | "this_year" | "last_year" | "custom";

export function presetRange(p: Preset): { from: string; to: string } {
  const d = new Date();
  const y = d.getFullYear(), m = d.getMonth(), q = Math.floor(m / 3);
  switch (p) {
    case "this_month": return { from: iso(new Date(y, m, 1)), to: today() };
    case "last_month": return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    case "this_quarter": return { from: iso(new Date(y, q * 3, 1)), to: today() };
    case "last_quarter": return { from: iso(new Date(y, q * 3 - 3, 1)), to: iso(new Date(y, q * 3, 0)) };
    case "this_year": return { from: iso(new Date(y, 0, 1)), to: today() };
    case "last_year": return { from: iso(new Date(y - 1, 0, 1)), to: iso(new Date(y - 1, 11, 31)) };
    default: return { from: iso(new Date(y, m, 1)), to: today() };
  }
}

export function usePeriod(initial: Preset = "this_month") {
  const [preset, setPreset] = useState<Preset>(initial);
  const [range, setRange] = useState(presetRange(initial));
  const pick = (p: Preset) => {
    setPreset(p);
    if (p !== "custom") setRange(presetRange(p));
  };
  return { preset, pick, ...range, setFrom: (from: string) => { setPreset("custom"); setRange((r) => ({ ...r, from })); }, setTo: (to: string) => { setPreset("custom"); setRange((r) => ({ ...r, to })); } };
}

export function PeriodPicker({ p, single }: { p: ReturnType<typeof usePeriod>; single?: boolean }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      {!single && (
        <Select value={p.preset} onChange={(e) => p.pick(e.target.value as Preset)} className="h-8 w-40 text-[13px]">
          <option value="this_month">This month</option>
          <option value="last_month">Last month</option>
          <option value="this_quarter">This quarter</option>
          <option value="last_quarter">Last quarter</option>
          <option value="this_year">This year</option>
          <option value="last_year">Last year</option>
          <option value="custom">Custom</option>
        </Select>
      )}
      {!single && <Input type="date" value={p.from} onChange={(e) => p.setFrom(e.target.value)} className="h-8 w-[150px] text-[13px]" />}
      {!single && <span className="text-ink-3">to</span>}
      <Input type="date" value={p.to} onChange={(e) => p.setTo(e.target.value)} className="h-8 w-[150px] text-[13px]" />
    </div>
  );
}
