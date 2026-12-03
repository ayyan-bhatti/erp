"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { PaymentEditor } from "@/components/PaymentEditor";
import { Empty } from "@/components/ui";

export default function NewMoneyPage() {
  const { kind } = useParams<{ kind: string }>();
  // ?doc=<invoice or bill id> pre-fills the allocation (read once, on the client).
  const [doc] = useState(() => (typeof window === "undefined" ? undefined : new URLSearchParams(window.location.search).get("doc") ?? undefined));
  if (kind !== "receipts" && kind !== "payments") return <Empty title="Page not found" />;
  return <PaymentEditor key={kind} kind={kind === "receipts" ? "receipt" : "payment"} preselectDoc={doc} />;
}
