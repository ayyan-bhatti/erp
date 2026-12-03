"use client";

import { useEffect, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { Shell } from "@/components/Shell";
import { useHydrated } from "@/components/Hydrated";
import { demoCompany } from "@/lib/seed";
import { LICENSE, isLocked } from "@/lib/license";

// The server (proxy.ts) has already checked the login before this renders.
export default function AppLayout({ children }: { children: ReactNode }) {
  const ready = useHydrated();
  const ensureCompany = useStore((s) => s.ensureCompany);
  const updateCompany = useStore((s) => s.updateCompany);
  const company = useStore((s) => s.companies.find((c) => c.id === s.activeId));

  useEffect(() => {
    if (!ready) return;
    ensureCompany(() =>
      LICENSE.demo
        ? demoCompany()
        : {
            company: {
              name: LICENSE.company || "My Company",
              legalName: LICENSE.company || "My Company",
              trn: "", vatRegistered: false, emirate: "DXB", address: "", phone: "", email: "",
              licenseNo: "", molId: "", employerBankRouting: "", bankDetails: "", invoiceFooter: "", fyStartMonth: 1,
            },
          },
    );
  }, [ready, ensureCompany]);

  // A licensed installation always carries the licensed name, whatever is in the browser.
  useEffect(() => {
    if (company && isLocked() && company.legalName !== LICENSE.company) updateCompany({ legalName: LICENSE.company });
  }, [company, updateCompany]);

  if (!ready || !company) return <div className="grid min-h-dvh place-items-center text-sm text-ink-3">Loading…</div>;
  return <Shell>{children}</Shell>;
}
