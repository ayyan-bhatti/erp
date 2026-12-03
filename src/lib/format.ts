export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const moneyFmt = new Intl.NumberFormat("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat("en-AE", { maximumFractionDigits: 0 });

/** 12,450.00 — no currency symbol, for tables. Negatives shown in brackets, the way accountants read them. */
export function money(n: number, opts: { brackets?: boolean } = {}) {
  const v = r2(n || 0);
  if (opts.brackets && v < 0) return `(${moneyFmt.format(-v)})`;
  return moneyFmt.format(v === 0 ? 0 : v);
}

export const aed = (n: number) => `AED ${money(n)}`;

/** 12.9K / 4.2M for chart axes and tiles. */
export function compact(n: number) {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${r2(n / 1_000_000)}M`;
  if (a >= 10_000) return `${Math.round(n / 1000)}K`;
  return intFmt.format(n);
}

export const int = (n: number) => intFmt.format(n);

/** ISO date (YYYY-MM-DD) in local time. */
export function iso(d: Date = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const today = () => iso();

export function addDays(isoDate: string, days: number) {
  const d = parseIso(isoDate);
  d.setDate(d.getDate() + days);
  return iso(d);
}

export function parseIso(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function daysBetween(a: string, b: string) {
  return Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / 86_400_000);
}

/** UAE convention: DD/MM/YYYY */
export function dmy(s?: string) {
  if (!s) return "—";
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};
export const monthShort = (ym: string) => MONTHS[Number(ym.split("-")[1]) - 1];

export function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ---- Amount in words (printed on tax invoices and cheques) ----
const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${ONES[h]} Hundred`);
  if (rest) parts.push(rest < 20 ? ONES[rest] : `${TENS[Math.floor(rest / 10)]}${rest % 10 ? "-" + ONES[rest % 10] : ""}`);
  return parts.join(" and ");
}

function words(n: number): string {
  if (n === 0) return "Zero";
  const scales: [number, string][] = [[1_000_000_000, "Billion"], [1_000_000, "Million"], [1000, "Thousand"]];
  const out: string[] = [];
  let rest = n;
  for (const [size, name] of scales) {
    if (rest >= size) {
      out.push(`${below1000(Math.floor(rest / size))} ${name}`);
      rest %= size;
    }
  }
  if (rest) out.push(below1000(rest));
  return out.join(" ");
}

export function amountInWords(n: number) {
  const v = r2(Math.abs(n));
  const dirhams = Math.floor(v);
  const fils = Math.round((v - dirhams) * 100);
  return `UAE Dirhams ${words(dirhams)}${fils ? ` and ${words(fils)} Fils` : ""} Only`;
}
