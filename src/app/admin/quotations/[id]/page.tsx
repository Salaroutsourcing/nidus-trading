"use client";

import { use } from "react";
import { QuotationEditor } from "@/components/admin/quotations/quotation-editor";

export default function QuotationEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <QuotationEditor quotationId={id} />;
}
