import type { Company, Employee, PayrollLine, PayrollRun } from "./types";
import { daysBetween, parseIso, r2, today } from "./format";

export const grossOf = (e: Employee) => r2(e.basic + e.housing + e.transport + e.otherAllowance);
export const allowancesOf = (e: Employee) => r2(e.housing + e.transport + e.otherAllowance);

export const netOf = (l: PayrollLine) => r2(l.basic + l.allowances + l.overtime - l.deductions);

/** Days in a YYYY-MM month. */
export const daysInMonth = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};

/** Fresh payroll lines for a month, pro-rated for joiners and leavers inside the month. */
export function draftLines(month: string, employees: Employee[]): PayrollLine[] {
  const dim = daysInMonth(month);
  const start = `${month}-01`;
  const end = `${month}-${String(dim).padStart(2, "0")}`;
  return employees
    .filter((e) => e.joinDate <= end && (e.status === "active" || (e.leftDate && e.leftDate >= start)))
    .map((e) => {
      const from = e.joinDate > start ? e.joinDate : start;
      const to = e.status === "left" && e.leftDate && e.leftDate < end ? e.leftDate : end;
      const days = Math.max(0, daysBetween(from, to) + 1);
      const f = days / dim;
      return {
        employeeId: e.id,
        daysPaid: days,
        basic: r2(e.basic * f),
        allowances: r2(allowancesOf(e) * f),
        overtime: 0,
        deductions: 0,
        note: "",
      };
    });
}

/**
 * End-of-service gratuity, UAE private sector (Federal Decree-Law 33 of 2021, Art. 51):
 * - nothing under one year of continuous service;
 * - 21 days' basic wage per year for the first five years;
 * - 30 days' basic wage per year after that;
 * - part years count pro rata (after the first full year);
 * - total capped at two years' wage.
 * Daily wage = basic × 12 ÷ 365. This is an estimate: unpaid leave days are not deducted here.
 */
export function gratuity(basic: number, joinDate: string, endDate = today()) {
  const days = daysBetween(joinDate, endDate) + 1;
  const years = days / 365;
  const daily = (basic * 12) / 365;
  if (years < 1) return { years, daily: r2(daily), amount: 0, cappedAt: r2(basic * 24), capped: false, firstFive: 0, after: 0 };
  const firstFive = Math.min(years, 5) * 21 * daily;
  const after = Math.max(0, years - 5) * 30 * daily;
  const raw = firstFive + after;
  const cap = basic * 24;
  return { years, daily: r2(daily), amount: r2(Math.min(raw, cap)), cappedAt: r2(cap), capped: raw > cap, firstFive: r2(firstFive), after: r2(after) };
}

// ---------------------------------------------------------------------------
// WPS Salary Information File (SIF)
// One EDR line per employee + one SCR control line. Banks / exchange houses accept
// this CSV-style layout; check field lengths with your agent before first upload.
// ---------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");

export function buildSif(company: Company, run: PayrollRun, employees: Employee[], leaveDays: Record<string, number> = {}) {
  const emp = new Map(employees.map((e) => [e.id, e]));
  const [y, m] = run.month.split("-");
  const start = `${run.month}-01`;
  const end = `${run.month}-${pad(daysInMonth(run.month))}`;
  const rows: string[] = [];
  let total = 0;
  const problems: string[] = [];
  for (const l of run.lines) {
    const e = emp.get(l.employeeId);
    if (!e) continue;
    const fixed = r2(l.basic + l.allowances);
    const variable = r2(l.overtime - l.deductions);
    total += fixed + variable;
    if (!/^\d{14}$/.test(e.personId)) problems.push(`${e.name}: person ID must be 14 digits`);
    if (!/^\d{9}$/.test(e.bankRouting)) problems.push(`${e.name}: bank routing code must be 9 digits`);
    if (!/^AE\d{21}$/.test(e.iban.replace(/\s/g, ""))) problems.push(`${e.name}: IBAN should be AE + 21 digits`);
    rows.push(["EDR", e.personId, e.bankRouting, e.iban.replace(/\s/g, ""), start, end, l.daysPaid, fixed.toFixed(2), variable.toFixed(2), leaveDays[e.id] ?? 0].join(","));
  }
  if (!/^\d{13}$/.test(company.molId)) problems.push("Company: MOHRE establishment ID must be 13 digits (Settings)");
  if (!/^\d{9}$/.test(company.employerBankRouting)) problems.push("Company: employer bank routing code must be 9 digits (Settings)");
  const now = new Date();
  const createdDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const createdTime = `${pad(now.getHours())}${pad(now.getMinutes())}`;
  rows.push(["SCR", company.molId, company.employerBankRouting, createdDate, createdTime, `${m}${y}`, run.lines.length, r2(total).toFixed(2), "AED", company.name.slice(0, 30)].join(","));
  const stamp = `${String(now.getFullYear()).slice(2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return { filename: `${company.molId || "0000000000000"}${stamp}.SIF`, content: rows.join("\r\n") + "\r\n", total: r2(total), problems };
}

// ---------------------------------------------------------------------------
// Document expiry
// ---------------------------------------------------------------------------

export const DOC_FIELDS = [
  ["passportExpiry", "Passport"],
  ["visaExpiry", "Residence visa"],
  ["emiratesIdExpiry", "Emirates ID"],
  ["labourCardExpiry", "Labour card"],
  ["insuranceExpiry", "Medical insurance"],
] as const;

export type ExpiryState = "expired" | "soon" | "ok" | "missing";

export function expiryState(date: string, asOf = today(), warnDays = 30): ExpiryState {
  if (!date) return "missing";
  const left = daysBetween(asOf, date);
  if (left < 0) return "expired";
  if (left <= warnDays) return "soon";
  return "ok";
}

export interface ExpiryItem { employee: Employee; doc: string; date: string; daysLeft: number; state: ExpiryState }

export function expiries(employees: Employee[], asOf = today(), warnDays = 60): ExpiryItem[] {
  const out: ExpiryItem[] = [];
  for (const e of employees) {
    if (e.status !== "active") continue;
    for (const [key, label] of DOC_FIELDS) {
      const date = e[key];
      if (!date) continue;
      const daysLeft = daysBetween(asOf, date);
      const state = expiryState(date, asOf, warnDays);
      if (state === "expired" || state === "soon") out.push({ employee: e, doc: label, date, daysLeft, state });
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

export const serviceYears = (join: string, asOf = today()) => r2((parseIso(asOf).getTime() - parseIso(join).getTime()) / (365 * 86_400_000));
