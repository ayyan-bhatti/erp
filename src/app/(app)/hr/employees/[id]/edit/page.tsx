"use client";

import { useParams } from "next/navigation";
import { useBooks } from "@/lib/store";
import { EmployeeForm } from "@/components/EmployeeForm";
import { Empty } from "@/components/ui";

export default function EditEmployeePage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useBooks();
  const e = data.employees.find((x) => x.id === id);
  if (!e) return <Empty title="Not found" />;
  return <EmployeeForm key={e.id} existing={e} />;
}
