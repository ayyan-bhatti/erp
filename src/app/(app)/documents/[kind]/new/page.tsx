"use client";

import { useParams } from "next/navigation";
import { docMetaBySlug } from "@/lib/docmeta";
import { DocEditor } from "@/components/DocEditor";
import { Empty } from "@/components/ui";

export default function NewDocPage() {
  const { kind } = useParams<{ kind: string }>();
  const meta = docMetaBySlug(kind);
  if (!meta || meta.kind === "pos") return <Empty title="Page not found" />;
  return <DocEditor key={meta.kind} meta={meta} />;
}
