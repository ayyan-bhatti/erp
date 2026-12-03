"use client";

import { useParams } from "next/navigation";
import { docMetaBySlug } from "@/lib/docmeta";
import { useBooks } from "@/lib/store";
import { DocView } from "@/components/DocView";
import { Button, Empty } from "@/components/ui";

export default function DocPage() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const { data } = useBooks();
  const meta = docMetaBySlug(kind);
  const doc = data.docs.find((d) => d.id === id);
  if (!meta || !doc) return <Empty title="Document not found" body="It may have been deleted." action={<Button href="/dashboard">Go to dashboard</Button>} />;
  return <DocView meta={meta} doc={doc} />;
}
