"use client";

import { useParams } from "next/navigation";
import { docMetaBySlug } from "@/lib/docmeta";
import { useBooks } from "@/lib/store";
import { DocEditor } from "@/components/DocEditor";
import { Empty } from "@/components/ui";

export default function EditDocPage() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const { data } = useBooks();
  const meta = docMetaBySlug(kind);
  const doc = data.docs.find((d) => d.id === id);
  if (!meta || !doc) return <Empty title="Document not found" />;
  return <DocEditor key={doc.id} meta={meta} existing={doc} />;
}
