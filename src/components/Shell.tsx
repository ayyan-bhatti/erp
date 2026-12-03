"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { LogOut, Menu, Search, X } from "lucide-react";
import { useStore, useBooks } from "@/lib/store";
import { NAV } from "./nav";
import { Wordmark } from "./ui";
import { expiries } from "@/lib/payroll";
import { DOC_ROUTE } from "@/lib/docmeta";
import { LICENSE, isLocked } from "@/lib/license";

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const { data } = useBooks();
  const alerts = useMemo(() => expiries(data.employees).length, [data.employees]);

  // Close the mobile menu whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh lg:pl-[248px]">
      {/* Sidebar */}
      <aside
        className={clsx(
          "no-print fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-side text-side-ink transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="sadu-band shrink-0" aria-hidden />
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard"><Wordmark light /></Link>
          <button className="rounded p-1 text-side-ink/70 hover:text-white lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <CompanyBadge />
        <button
          onClick={() => setPalette(true)}
          className="mx-3 mb-2 mt-1 flex h-8 items-center gap-2 rounded-md bg-side-2 px-2.5 text-[13px] text-side-ink/70 hover:text-white"
        >
          <Search size={14} /> Find anything
          <kbd className="ml-auto rounded border border-white/10 px-1 text-[10.5px] text-side-ink/60">Ctrl K</kbd>
        </button>
        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          {NAV.map((g, gi) => (
            <div key={gi} className="mt-3">
              {g.label && <p className="mb-1 px-2 text-[11.5px] font-medium text-side-ink/45">{g.label}</p>}
              {g.items.map((it) => {
                const active = pathname === it.href || pathname.startsWith(it.href + "/");
                const Icon = it.icon;
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    className={clsx(
                      "group relative flex h-8 items-center gap-2.5 rounded-md px-2 text-[13.5px] transition-colors",
                      active ? "bg-white/[0.08] text-white" : "text-side-ink/80 hover:bg-white/[0.04] hover:text-white",
                    )}
                  >
                    {active && <span className="absolute -left-3 top-1.5 h-5 w-[3px] rounded-r bg-sadu" />}
                    <Icon size={16} strokeWidth={1.75} className={active ? "text-white" : "text-side-ink/55 group-hover:text-side-ink"} />
                    {it.label}
                    {it.href === "/hr/expiry" && alerts > 0 && (
                      <span className="ml-auto rounded bg-sadu px-1.5 text-[11px] font-semibold text-white">{alerts}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <UserFooter />
      </aside>
      {open && <div className="no-print fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Mobile top bar */}
      <div className="no-print sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-line bg-paper/95 px-3 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} className="rounded p-1.5 hover:bg-sunken" aria-label="Open menu"><Menu size={18} /></button>
        <Wordmark />
        <button onClick={() => setPalette(true)} className="ml-auto rounded p-1.5 hover:bg-sunken" aria-label="Search"><Search size={18} /></button>
      </div>

      <main className="app-main mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
    </div>
  );
}

function CompanyBadge() {
  const company = useStore((s) => s.companies.find((c) => c.id === s.activeId));
  if (!company) return null;
  return (
    <div className="mx-3 flex items-center gap-2.5 rounded-md border border-white/10 px-2.5 py-2">
      <span className="grid size-7 shrink-0 place-items-center rounded bg-white/[0.08] font-display text-[13px] font-bold text-white">
        {company.name.slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-white">{company.name}</span>
        <span className="block truncate text-[11px] text-side-ink/55">{company.vatRegistered ? `TRN ${company.trn}` : "Not VAT registered"}</span>
      </span>
    </div>
  );
}

function UserFooter() {
  const user = useStore((s) => s.user);
  const signOut = useStore((s) => s.signOut);
  const router = useRouter();
  const email = user?.email ?? "";
  const [busy, setBusy] = useState(false);
  return (
    <div className="border-t border-white/[0.07] px-4 py-3">
      <div className="flex items-center gap-2.5">
        <span className="grid size-7 place-items-center rounded-full bg-side-2 text-[12px] font-semibold text-white">A</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] text-white">Administrator</p>
          {email && <p className="truncate text-[11px] text-side-ink/55">{email}</p>}
        </div>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
            signOut();
            router.replace("/login");
            router.refresh();
          }}
          className="rounded p-1.5 text-side-ink/60 hover:bg-white/5 hover:text-white"
          title="Sign out"
        >
          <LogOut size={15} />
        </button>
      </div>
      {isLocked() && <p className="mt-2 truncate text-[10.5px] text-side-ink/40">Licensed to {LICENSE.company}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ctrl+K: jump to any screen, document, customer, supplier, item or employee
// ---------------------------------------------------------------------------

function CommandPalette({ onClose }: { onClose: () => void }) {
  const { data } = useBooks();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);

  const all = useMemo(() => {
    const out: { label: string; hint: string; href: string }[] = [];
    for (const g of NAV) for (const it of g.items) out.push({ label: it.label, hint: "Screen", href: it.href });
    out.push({ label: "New invoice", hint: "Action", href: "/documents/invoices/new" });
    out.push({ label: "New bill", hint: "Action", href: "/documents/bills/new" });
    out.push({ label: "New receipt", hint: "Action", href: "/money/receipts/new" });
    out.push({ label: "New payment", hint: "Action", href: "/money/payments/new" });
    for (const p of data.parties) out.push({ label: p.name, hint: p.kind === "customer" ? "Customer" : "Supplier", href: `/parties/${p.kind}s/${p.id}` });
    for (const i of data.items) out.push({ label: `${i.name} · ${i.sku}`, hint: "Item", href: `/items/${i.id}` });
    for (const e of data.employees) out.push({ label: e.name, hint: "Employee", href: `/hr/employees/${e.id}` });
    for (const d of [...data.docs].reverse()) {
      const party = data.parties.find((p) => p.id === d.partyId)?.name ?? "Walk-in";
      out.push({ label: `${d.number} · ${party}`, hint: DOC_ROUTE[d.kind].single, href: `/documents/${DOC_ROUTE[d.kind].slug}/${d.id}` });
    }
    return out;
  }, [data]);

  const results = useMemo(() => {
    const n = q.trim().toLowerCase();
    const list = n ? all.filter((x) => x.label.toLowerCase().includes(n) || x.hint.toLowerCase().includes(n)) : all.filter((x) => x.hint === "Screen" || x.hint === "Action");
    return list.slice(0, 12);
  }, [all, q]);

  const go = (href: string) => {
    router.push(href);
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center bg-[#191715]/45 px-4 pt-[12vh]" onClick={onClose}>
      <div className="w-full max-w-lg overflow-hidden rounded-lg border border-line bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search size={16} className="text-ink-3" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, results.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
              if (e.key === "Enter" && results[sel]) go(results[sel].href);
            }}
            placeholder="Search invoices, customers, items, screens…"
            className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-3"
          />
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-1.5">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">No matches</li>}
          {results.map((r, i) => (
            <li key={r.href + i}>
              <button
                onMouseEnter={() => setSel(i)}
                onClick={() => go(r.href)}
                className={clsx("flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm", i === sel ? "bg-brand-soft text-brand-ink" : "text-ink")}
              >
                <span className="truncate">{r.label}</span>
                <span className="ml-3 shrink-0 text-xs text-ink-3">{r.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
