"use client";

import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/page-header";
import { InvoiceSettingsForm } from "@/components/admin/invoice-settings-form";
import { Button } from "@/components/ui/button";

export default function AdminSettingsPage() {
  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Settings"
        description="Company tax identity and default invoice terms used when you issue documents."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/invoices">Invoice ledger</Link>
          </Button>
        }
      />
      <InvoiceSettingsForm />
    </div>
  );
}
