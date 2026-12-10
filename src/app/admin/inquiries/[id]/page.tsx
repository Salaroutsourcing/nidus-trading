"use client";

import { use } from "react";
import { CustomerFile } from "@/components/admin/customers/customer-file";

export default function CustomerFilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <CustomerFile customerId={id} />;
}
