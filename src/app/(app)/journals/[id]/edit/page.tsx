"use client";

import { useParams } from "next/navigation";
import { useBooks } from "@/lib/store";
import { JournalEditor } from "@/components/JournalEditor";
import { Empty } from "@/components/ui";

export default function EditJournalPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useBooks();
  const j = data.journals.find((x) => x.id === id);
  if (!j) return <Empty title="Not found" />;
  return <JournalEditor key={j.id} existing={j} />;
}
