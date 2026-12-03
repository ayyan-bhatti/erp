"use client";

import { useParams } from "next/navigation";
import { docMetaBySlug } from "@/lib/docmeta";
import { DocList } from "@/components/DocList";
import { Empty } from "@/components/ui";

export default function DocListPage() {
  const { kind } = useParams<{ kind: string }>();
  const meta = docMetaBySlug(kind);
  if (!meta || meta.kind === "pos") return <Empty title="Page not found" />;
  return <DocList key={meta.kind} meta={meta} />;
}
