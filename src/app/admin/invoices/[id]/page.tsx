"use client";

import { use } from "react";
import { InvoiceEditor } from "@/components/admin/invoices/invoice-editor";

export default function InvoiceEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <InvoiceEditor invoiceId={id === "new" ? null : id} />;
}
