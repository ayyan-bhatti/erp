"use client";

// Local-first store. Everything lives in the browser (localStorage) until a Supabase
// project is connected; the shape mirrors the tables in supabase/schema.sql so the
// swap is a data-layer change, not a rewrite of the screens.

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useMemo } from "react";
import type { Company, CompanyData, ID } from "./types";
import { defaultAccounts } from "./coa";
import { uid } from "./format";
import { buildEntries } from "./ledger";

export type Collection = Exclude<keyof CompanyData, "counters">;
type Rec<K extends Collection> = CompanyData[K][number];

export const NUMBER_PREFIX = {
  invoice: "INV",
  bill: "BILL",
  quotation: "QT",
  credit_note: "CN",
  pos: "POS",
  receipt: "RCT",
  payment: "PV",
  journal: "JV",
} as const;
export type Series = keyof typeof NUMBER_PREFIX;

export const emptyData = (): CompanyData => ({
  accounts: defaultAccounts(),
  parties: [],
  items: [],
  docs: [],
  payments: [],
  journals: [],
  adjustments: [],
  employees: [],
  leaves: [],
  payroll: [],
  counters: {},
});

interface State {
  companies: Company[];
  data: Record<ID, CompanyData>;
  activeId: ID | null;
  user: { name: string; email: string } | null;

  signIn: (u: { name: string; email: string }) => void;
  signOut: () => void;
  /** One installation holds one company: create it on first login, never a second one. */
  ensureCompany: (make: () => { company: Omit<Company, "id" | "createdAt"> & { createdAt?: string }; data?: CompanyData }) => void;
  updateCompany: (patch: Partial<Company>) => void;
  /** Restore a backup over the current company's books. */
  replaceData: (data: CompanyData, profile?: Partial<Company>) => void;

  upsert: <K extends Collection>(key: K, rec: Rec<K>) => void;
  upsertMany: <K extends Collection>(key: K, recs: Rec<K>[]) => void;
  remove: <K extends Collection>(key: K, id: ID) => void;
  /** Reserve the next number in a series, e.g. INV-0042. */
  nextNumber: (series: Series) => string;
  peekNumber: (series: Series) => string;
}

const fmtNo = (series: Series, n: number) => `${NUMBER_PREFIX[series]}-${String(n).padStart(4, "0")}`;

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const patchData = (fn: (d: CompanyData) => CompanyData) => {
        const id = get().activeId;
        if (!id) return;
        set((s) => ({ data: { ...s.data, [id]: fn(s.data[id]) } }));
      };
      return {
        companies: [],
        data: {},
        activeId: null,
        user: null,

        signIn: (u) => set({ user: u }),
        signOut: () => set({ user: null }),

        ensureCompany: (make) =>
          set((s) => {
            const existing = s.companies.find((c) => c.id === s.activeId) ?? s.companies[0];
            if (existing) return s.activeId === existing.id ? s : { activeId: existing.id };
            const { company: c, data } = make();
            const id = uid();
            const company: Company = { ...c, id, createdAt: c.createdAt ?? new Date().toISOString() };
            return { companies: [company], data: { [id]: data ?? emptyData() }, activeId: id };
          }),
        updateCompany: (patch) => {
          const id = get().activeId;
          set((s) => ({ companies: s.companies.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
        },
        replaceData: (data, profile) => {
          const id = get().activeId;
          if (!id) return;
          set((s) => ({
            data: { ...s.data, [id]: data },
            companies: profile ? s.companies.map((c) => (c.id === id ? { ...c, ...profile, id } : c)) : s.companies,
          }));
        },

        upsert: (key, rec) =>
          patchData((d) => {
            const list = d[key] as { id: ID }[];
            const i = list.findIndex((x) => x.id === (rec as { id: ID }).id);
            const next = i >= 0 ? list.map((x, j) => (j === i ? rec : x)) : [...list, rec];
            return { ...d, [key]: next };
          }),
        upsertMany: (key, recs) =>
          patchData((d) => {
            const map = new Map((d[key] as { id: ID }[]).map((x) => [x.id, x]));
            for (const r of recs as { id: ID }[]) map.set(r.id, r);
            return { ...d, [key]: [...map.values()] };
          }),
        remove: (key, id) => patchData((d) => ({ ...d, [key]: (d[key] as { id: ID }[]).filter((x) => x.id !== id) })),

        nextNumber: (series) => {
          const id = get().activeId!;
          const n = (get().data[id]?.counters[series] ?? 0) + 1;
          patchData((d) => ({ ...d, counters: { ...d.counters, [series]: n } }));
          return fmtNo(series, n);
        },
        peekNumber: (series) => {
          const id = get().activeId!;
          return fmtNo(series, (get().data[id]?.counters[series] ?? 0) + 1);
        },
      };
    },
    { name: "mizan:v1", version: 1 },
  ),
);

/** The active company and its data. Only call inside the signed-in app shell. */
export function useBooks() {
  const activeId = useStore((s) => s.activeId);
  const company = useStore((s) => s.companies.find((c) => c.id === s.activeId));
  const data = useStore((s) => (activeId ? s.data[activeId] : undefined));
  if (!company || !data) throw new Error("No active company");
  return { company, data };
}

/** Ledger entries for the active company, recomputed only when the data changes. */
export function useEntries() {
  const { company, data } = useBooks();
  return useMemo(() => buildEntries(company, data), [company, data]);
}
