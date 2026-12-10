import type { InvoiceKind } from "@/lib/invoices/totals";

export type InvoiceStatus = "DRAFT" | "ISSUED" | "VOID";

export type InvoicePartyDTO = {
  id: string;
  customerReference: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  ntn: string | null;
  strn: string | null;
  registered: boolean;
};

export type InvoiceLineDTO = {
  id: string;
  description: string;
  sku: string | null;
  hsCode: string | null;
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type InvoiceDocument = {
  referenceNumber: string;
  customerReference: string;
  kind: InvoiceKind;
  status: InvoiceStatus;
  issuedAt: string | null;
  createdAt: string;
  retainUntil: string;
  voidReason: string | null;
  seller: {
    name: string;
    address: string;
    phone: string;
    email: string;
    ntn: string | null;
    strn: string | null;
  };
  buyer: {
    name: string;
    company: string | null;
    email: string | null;
    phone: string | null;
    address: string;
    city: string | null;
    ntn: string | null;
    strn: string | null;
    registered: boolean;
  };
  items: Array<{
    description: string;
    sku: string | null;
    hsCode: string | null;
    unit: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal: number;
  discount: number;
  taxableAmount: number;
  salesTax: number;
  furtherTax: number;
  shipping: number;
  total: number;
  salesTaxRate: number;
  furtherTaxRate: number;
  poNumber: string | null;
  notes: string | null;
  terms: string | null;
  paymentDetails: string | null;
  orderNumber: string | null;
  systemGenerated: boolean;
};

export type InvoiceEventDTO = {
  id: string;
  action: string;
  actorEmail: string | null;
  detail: string | null;
  createdAt: string;
};

export type InvoiceDTO = {
  id: string;
  referenceNumber: string;
  customerReference: string;
  kind: InvoiceKind;
  status: InvoiceStatus;
  buyerRegistered: boolean;
  applyFurtherTax: boolean;
  salesTaxRate: number;
  furtherTaxRate: number;
  subtotal: number;
  discount: number;
  taxableAmount: number;
  salesTax: number;
  furtherTax: number;
  shipping: number;
  total: number;
  poNumber: string | null;
  notes: string | null;
  terms: string | null;
  paymentDetails: string | null;
  sellerNtn: string | null;
  sellerStrn: string | null;
  orderId: string | null;
  orderNumber: string | null;
  inquiryId: string | null;
  inquirySubject: string | null;
  hiddenChargePercent: number;
  systemGenerated: boolean;
  issuedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  retainUntil: string;
  createdAt: string;
  updatedAt: string;
  identityLocked: boolean;
  party: InvoicePartyDTO;
  items: InvoiceLineDTO[];
  events: InvoiceEventDTO[];
  document: InvoiceDocument;
};

export type InvoiceSettingsDTO = {
  sellerNtn: string;
  sellerStrn: string;
  salesTaxRate: number;
  furtherTaxRate: number;
  paymentDetails: string;
  defaultTerms: string;
};

export type InvoiceSummary = {
  drafts: number;
  issued: number;
  voided: number;
  commercialTotal: number;
  salesTaxInvoiceTotal: number;
  salesTaxCollected: number;
};

export type ReferenceRegisterRow = {
  referenceNumber: string;
  customerReference: string;
  lockedName: string;
  lockedCompany: string | null;
  lockedNtn: string | null;
  lockedPhone: string | null;
  lockedEmail: string | null;
  allocatedAt: string;
  invoiceId: string;
  kind: InvoiceKind;
  status: InvoiceStatus;
  total: number;
  retainUntil: string;
};
