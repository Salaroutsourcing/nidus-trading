export type QuoteStatus = "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED" | "EXPIRED" | "INVOICED";

export type QuoteLinePublic = {
  description: string;
  sku: string;
  unit: string;
  quantity: number;
  sellPrice: number;
  amount: number;
};

export type QuoteLineAdmin = QuoteLinePublic & {
  sourceName: string;
  sourceRef: string;
  buyPrice: number;
  lineExpense: number;
  lineCost: number;
};

export type QuoteExpenseAdmin = {
  label: string;
  amount: number;
  note: string;
};

export type QuotePublic = {
  number: string;
  status: QuoteStatus;
  customerName: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  ntn: string;
  validUntil: string | null;
  expired: boolean;
  incoterm: string;
  leadTime: string;
  paymentTerms: string;
  deliveryTerms: string;
  warranty: string;
  notes: string;
  discount: number;
  shipping: number;
  chargeSalesTax: boolean;
  salesTaxRate: number;
  items: QuoteLinePublic[];
  sellSubtotal: number;
  salesTax: number;
  sellTotal: number;
  issuedOn: string;
};

export type QuoteAdmin = Omit<QuotePublic, "items"> & {
  id: string;
  inquiryId: string | null;
  publicToken: string;
  internalNotes: string;
  items: QuoteLineAdmin[];
  expenses: QuoteExpenseAdmin[];
  costTotal: number;
  expenseTotal: number;
  margin: number;
  marginPercent: number;
  salesInvoiceId: string | null;
  editable: boolean;
};

export type QuoteListItem = {
  id: string;
  number: string;
  status: QuoteStatus;
  customerName: string;
  company: string;
  sellTotal: number;
  margin: number;
  validUntil: string | null;
  updatedAt: string;
};
