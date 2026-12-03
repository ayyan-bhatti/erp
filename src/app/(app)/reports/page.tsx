"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { REPORTS } from "./registry";

export default function ReportsPage() {
  const groups = [...new Set(REPORTS.map((r) => r.group))];
  return (
    <>
      <PageHeader title="Reports" sub="Every report is worked out live from your documents, so it always matches the books." />
      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g}>
            <p className="eyebrow mb-2">{g}</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {REPORTS.filter((r) => r.group === g).map((r) => (
                <Link key={r.slug} href={`/reports/${r.slug}`} className="group flex items-start gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong">
                  <div className="flex-1">
                    <p className="font-medium">{r.title}</p>
                    <p className="mt-0.5 text-[13px] text-ink-3">{r.blurb}</p>
                  </div>
                  <ArrowRight size={16} className="mt-0.5 text-ink-3 group-hover:text-brand" />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
