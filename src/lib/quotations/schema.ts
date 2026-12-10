import { z } from "zod";
import { firstIssue } from "@/lib/invoices/schema";

const blank = z.string().trim().max(300).optional().or(z.literal(""));

export const quoteLineSchema = z.object({
  description: z.string().trim().min(1).max(200),
  sku: blank,
  unit: z.string().trim().min(1).max(16).default("Nos"),
  quantity: z.number().positive().max(1_000_000),
  sellPrice: z.number().min(0).max(1_000_000_000),
  sourceName: blank,
  sourceRef: blank,
  buyPrice: z.number().min(0).max(1_000_000_000).default(0),
  lineExpense: z.number().min(0).max(1_000_000_000).default(0),
});

export const quoteExpenseSchema = z.object({
  label: z.string().trim().min(1).max(80),
  amount: z.number().min(0).max(1_000_000_000),
  note: blank,
});

export const quoteBodySchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  company: blank,
  email: z
    .string()
    .trim()
    .max(160)
    .refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email."),
  phone: z.string().trim().max(30).default(""),
  address: blank,
  city: blank,
  ntn: blank,
  validUntil: z.string().trim().max(40).optional().or(z.literal("")),
  incoterm: blank,
  leadTime: blank,
  paymentTerms: blank,
  deliveryTerms: blank,
  warranty: blank,
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  internalNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  discount: z.number().min(0).max(1_000_000_000).default(0),
  shipping: z.number().min(0).max(1_000_000_000).default(0),
  chargeSalesTax: z.boolean().default(false),
  salesTaxRate: z.number().min(0).max(100).default(18),
  items: z.array(quoteLineSchema).min(1).max(80),
  expenses: z.array(quoteExpenseSchema).max(30).default([]),
});

export const quoteStatusSchema = z.object({
  status: z.enum(["DRAFT", "SENT", "ACCEPTED", "DECLINED", "EXPIRED"]),
});

export const fromInquirySchema = z.object({
  inquiryId: z.string().min(8).max(40),
});

export type QuoteBody = z.infer<typeof quoteBodySchema>;

export function quoteErrorMessage(error: z.ZodError) {
  return firstIssue(error);
}
