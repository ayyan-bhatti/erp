import type { Emirate, VatCode } from "./types";

export const EMIRATES: { code: Emirate; name: string; box: string }[] = [
  { code: "AUH", name: "Abu Dhabi", box: "1a" },
  { code: "DXB", name: "Dubai", box: "1b" },
  { code: "SHJ", name: "Sharjah", box: "1c" },
  { code: "AJM", name: "Ajman", box: "1d" },
  { code: "UAQ", name: "Umm Al Quwain", box: "1e" },
  { code: "RAK", name: "Ras Al Khaimah", box: "1f" },
  { code: "FUJ", name: "Fujairah", box: "1g" },
];

export const emirateName = (c: Emirate) => EMIRATES.find((e) => e.code === c)?.name ?? c;

export const VAT_CODES: { code: VatCode; label: string; rate: number }[] = [
  { code: "SR", label: "Standard 5%", rate: 0.05 },
  { code: "ZR", label: "Zero rated 0%", rate: 0 },
  { code: "EX", label: "Exempt", rate: 0 },
  { code: "OS", label: "Out of scope", rate: 0 },
];

export const vatRate = (c: VatCode) => VAT_CODES.find((v) => v.code === c)?.rate ?? 0;

/** A TRN is 15 digits and starts with 100 for UAE registrations. Loose check: digits only, length 15. */
export const validTrn = (t: string) => /^\d{15}$/.test(t.replace(/\s/g, ""));

/** Format a TRN as 100-1234-5678-9123 for printing. */
export function fmtTrn(t: string) {
  const d = t.replace(/\D/g, "");
  if (d.length !== 15) return t;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7, 11)}-${d.slice(11)}`;
}

export const NATIONALITIES = [
  "Emirati", "Indian", "Pakistani", "Bangladeshi", "Filipino", "Egyptian", "Nepali", "Sri Lankan",
  "Jordanian", "Syrian", "Lebanese", "Sudanese", "British", "Other",
];
