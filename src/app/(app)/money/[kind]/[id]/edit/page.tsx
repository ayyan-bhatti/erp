"use client";

import { useParams } from "next/navigation";
import { useBooks } from "@/lib/store";
import { PaymentEditor } from "@/components/PaymentEditor";
import { Empty } from "@/components/ui";

export default function EditMoneyPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useBooks();
  const p = data.payments.find((x) => x.id === id);
  if (!p) return <Empty title="Not found" />;
  return <PaymentEditor key={p.id} kind={p.kind} existing={p} />;
}
