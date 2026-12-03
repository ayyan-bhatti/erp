import type { Doc, ID } from "@/lib/types";
import { payState } from "@/lib/ledger";
import { today } from "@/lib/format";
import { Badge } from "./ui";

export function docStatusLabel(doc: Doc, vatOn: boolean, alloc: Record<ID, number>): { label: string; tone: "neutral" | "ok" | "warn" | "bad" | "brand" | "brass" } {
  if (doc.status === "void") return { label: "Void", tone: "neutral" };
  if (doc.status === "draft") return { label: "Draft", tone: "brass" };
  if (doc.kind === "quotation") {
    if (doc.convertedTo) return { label: "Invoiced", tone: "ok" };
    if (doc.dueDate && doc.dueDate < today()) return { label: "Expired", tone: "neutral" };
    return { label: "Open", tone: "brand" };
  }
  if (doc.kind === "credit_note") return { label: "Issued", tone: "brand" };
  if (doc.kind === "pos") return { label: "Paid", tone: "ok" };
  const s = payState(doc, vatOn, alloc);
  return {
    paid: { label: "Paid", tone: "ok" as const },
    partial: { label: "Part paid", tone: "warn" as const },
    unpaid: { label: "Unpaid", tone: "neutral" as const },
    overdue: { label: "Overdue", tone: "bad" as const },
  }[s];
}

export function DocStatus({ doc, vatOn, alloc }: { doc: Doc; vatOn: boolean; alloc: Record<ID, number> }) {
  const s = docStatusLabel(doc, vatOn, alloc);
  return <Badge tone={s.tone} dot>{s.label}</Badge>;
}
