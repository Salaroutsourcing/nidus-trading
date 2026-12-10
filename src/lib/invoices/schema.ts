import { z } from "zod";

const blank = z.string().trim().max(300).optional().or(z.literal(""));

export const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  company: blank,
  email: z
    .string()
    .trim()
    .max(160)
    .refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email."),
  phone: z.string().trim().min(7).max(30),
  address: z.string().trim().min(5).max(300),
  city: blank,
  ntn: z.string().trim().max(20).optional().or(z.literal("")),
  strn: z.string().trim().max(20).optional().or(z.literal("")),
  registered: z.boolean().default(false),
});

export const lineSchema = z.object({
  description: z.string().trim().min(1).max(200),
  sku: z.string().trim().max(40).optional().or(z.literal("")),
  hsCode: z.string().trim().max(20).optional().or(z.literal("")),
  unit: z.string().trim().min(1).max(16).default("Nos"),
  quantity: z.number().positive().max(1_000_000),
  unitPrice: z.number().min(0).max(1_000_000_000),
});

export const draftSchema = z
  .object({
    partyId: z.string().min(8).max(40).optional(),
    customer: customerSchema.optional(),
    items: z.array(lineSchema).min(1).max(100),
    discount: z.number().min(0).max(1_000_000_000).default(0),
    shipping: z.number().min(0).max(1_000_000_000).default(0),
    kind: z.enum(["COMMERCIAL", "SALES_TAX"]).default("COMMERCIAL"),
    applyFurtherTax: z.boolean().default(false),
    salesTaxRate: z.number().min(0).max(100).optional(),
    buyerRegistered: z.boolean().optional(),
    poNumber: z.string().trim().max(60).optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    terms: z.string().trim().max(2000).optional().or(z.literal("")),
    paymentDetails: z.string().trim().max(1000).optional().or(z.literal("")),
    hiddenChargePercent: z.number().min(0).max(100).default(0),
    systemGenerated: z.boolean().default(false),
  })
  .refine((value) => Boolean(value.partyId || value.customer), {
    message: "Choose a saved customer or enter a new one.",
  });

export const updateDraftSchema = z.object({
  customer: customerSchema.optional(),
  items: z.array(lineSchema).min(1).max(100),
  discount: z.number().min(0).max(1_000_000_000).default(0),
  shipping: z.number().min(0).max(1_000_000_000).default(0),
  kind: z.enum(["COMMERCIAL", "SALES_TAX"]).default("COMMERCIAL"),
  applyFurtherTax: z.boolean().default(false),
  salesTaxRate: z.number().min(0).max(100).optional(),
  buyerRegistered: z.boolean().default(false),
  poNumber: z.string().trim().max(60).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  terms: z.string().trim().max(2000).optional().or(z.literal("")),
  paymentDetails: z.string().trim().max(1000).optional().or(z.literal("")),
  hiddenChargePercent: z.number().min(0).max(100).default(0),
  systemGenerated: z.boolean().default(false),
});

export const taxModeSchema = z.object({
  mode: z.enum(["COMMERCIAL", "SALES_TAX"]),
  applyFurtherTax: z.boolean().optional(),
  salesTaxRate: z.number().min(0).max(100).optional(),
});

export const voidSchema = z.object({
  reason: z.string().trim().min(8).max(500),
});

export const settingsSchema = z.object({
  sellerNtn: z.string().trim().max(20),
  sellerStrn: z.string().trim().max(20),
  salesTaxRate: z.number().gt(0).max(100),
  furtherTaxRate: z.number().min(0).max(100),
  paymentDetails: z.string().trim().max(1000),
  defaultTerms: z.string().trim().min(10).max(2000),
});

export const fromOrderSchema = z.object({
  orderId: z.string().min(8).max(40),
});

export const fromInquirySchema = z.object({
  inquiryId: z.string().min(8).max(40),
});

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message || "Please check the form fields.";
}
