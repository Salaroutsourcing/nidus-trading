"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { InvoicePreview } from "@/components/admin/invoices/invoice-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminFetch } from "@/lib/admin-fetch";
import { formatInvoiceDate, formatInvoiceDateTime, formatInvoiceMoney } from "@/lib/invoices/format";
import { computeTotals, lineGrossPaisa, fromPaisa, upliftUnitPrice, type InvoiceKind } from "@/lib/invoices/totals";
import type { InvoiceDTO, InvoicePartyDTO, InvoiceSettingsDTO } from "@/lib/invoices/types";

type Line = {
  key: string;
  description: string;
  sku: string;
  hsCode: string;
  unit: string;
  quantity: string;
  unitPrice: string;
};

type FormState = {
  partyId: string | null;
  customerReference: string | null;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  ntn: string;
  strn: string;
  registered: boolean;
  kind: InvoiceKind;
  applyFurtherTax: boolean;
  salesTaxRate: string;
  discount: string;
  shipping: string;
  poNumber: string;
  notes: string;
  terms: string;
  paymentDetails: string;
  hiddenChargePercent: string;
  systemGenerated: boolean;
  items: Line[];
};

const UNITS = ["Nos", "Set", "Mtr", "Kg", "Lot", "Job"];

function blankLine(): Line {
  return {
    key: Math.random().toString(36).slice(2),
    description: "",
    sku: "",
    hsCode: "",
    unit: "Nos",
    quantity: "1",
    unitPrice: "",
  };
}

function emptyForm(rate: string): FormState {
  return {
    partyId: null,
    customerReference: null,
    name: "",
    company: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    ntn: "",
    strn: "",
    registered: false,
    kind: "COMMERCIAL",
    applyFurtherTax: false,
    salesTaxRate: rate,
    discount: "0",
    shipping: "0",
    poNumber: "",
    notes: "",
    terms: "",
    paymentDetails: "",
    hiddenChargePercent: "0",
    systemGenerated: false,
    items: [blankLine()],
  };
}

function formFromInvoice(invoice: InvoiceDTO, rate: string): FormState {
  return {
    partyId: invoice.party.id,
    customerReference: invoice.customerReference,
    name: invoice.party.name,
    company: invoice.party.company || "",
    email: invoice.party.email || "",
    phone: invoice.party.phone || "",
    address: invoice.party.address,
    city: invoice.party.city || "",
    ntn: invoice.party.ntn || "",
    strn: invoice.party.strn || "",
    registered: invoice.buyerRegistered,
    kind: invoice.kind,
    applyFurtherTax: invoice.applyFurtherTax,
    salesTaxRate: String(invoice.kind === "SALES_TAX" ? invoice.salesTaxRate : rate),
    discount: String(invoice.discount),
    shipping: String(invoice.shipping),
    poNumber: invoice.poNumber || "",
    notes: invoice.notes || "",
    terms: invoice.terms || "",
    paymentDetails: invoice.paymentDetails || "",
    hiddenChargePercent: String(invoice.hiddenChargePercent || 0),
    systemGenerated: invoice.systemGenerated,
    items: invoice.items.map((item) => ({
      key: item.id,
      description: item.description,
      sku: item.sku || "",
      hsCode: item.hsCode || "",
      unit: item.unit,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
    })),
  };
}

function num(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function InvoiceEditor({ invoiceId }: { invoiceId: string | null }) {
  const router = useRouter();
  const idempotencyKey = useRef(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `inv${Date.now()}`
  );
  const [settings, setSettings] = useState<InvoiceSettingsDTO | null>(null);
  const [invoice, setInvoice] = useState<InvoiceDTO | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm("18"));
  const [matches, setMatches] = useState<InvoicePartyDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [voidReason, setVoidReason] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const nextSettings = await adminFetch<InvoiceSettingsDTO>("/api/invoices/ledger/settings");
        if (cancelled) return;
        setSettings(nextSettings);
        if (!invoiceId) {
          setForm(emptyForm(String(nextSettings.salesTaxRate)));
          return;
        }
        const next = await adminFetch<InvoiceDTO>(`/api/invoices/ledger/${invoiceId}`);
        if (cancelled) return;
        setInvoice(next);
        setForm(formFromInvoice(next, String(nextSettings.salesTaxRate)));
      } catch (error) {
        if (!cancelled) toast.error(error instanceof Error ? error.message : "Could not open the invoice");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [invoiceId]);

  useEffect(() => {
    if (invoiceId || form.partyId || form.name.trim().length < 2) {
      setMatches([]);
      return;
    }
    const handle = setTimeout(() => {
      void adminFetch<InvoicePartyDTO[]>(
        `/api/invoices/ledger/parties?suggest=1&q=${encodeURIComponent(form.name.trim())}`
      )
        .then(setMatches)
        .catch(() => setMatches([]));
    }, 250);
    return () => clearTimeout(handle);
  }, [form.name, form.partyId, invoiceId]);

  const readOnly = invoice?.status === "VOID";
  const identityLocked = Boolean(invoice?.identityLocked);

  const preview = useMemo(() => {
    const base = buildPreview(form, settings);
    if (!invoice) return base;
    return {
      ...base,
      referenceNumber: invoice.referenceNumber,
      customerReference: invoice.customerReference,
      status: invoice.status,
      retainUntil: invoice.retainUntil,
    };
  }, [form, settings, invoice]);

  function patch(partial: Partial<FormState>) {
    setForm((current) => ({ ...current, ...partial }));
  }

  function patchLine(key: string, partial: Partial<Line>) {
    setForm((current) => ({
      ...current,
      items: current.items.map((line) => (line.key === key ? { ...line, ...partial } : line)),
    }));
  }

  async function persist(next: FormState, issueAfter: boolean) {
    const body = buildBody(next, Boolean(invoiceId));
    setBusy(true);
    try {
      let saved = invoiceId
        ? await adminFetch<InvoiceDTO>(`/api/invoices/ledger/${invoiceId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          })
        : await adminFetch<InvoiceDTO>("/api/invoices/ledger", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Idempotency-Key": idempotencyKey.current,
            },
            body: JSON.stringify(body),
          });
      if (issueAfter && settings && (settings.sellerNtn.trim() || settings.sellerStrn.trim())) {
        try {
          const savedSettings = await adminFetch<InvoiceSettingsDTO>("/api/invoices/ledger/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(settings),
          });
          setSettings(savedSettings);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "NTN was not saved. The invoice will still be issued.");
        }
      }
      if (issueAfter) {
        saved = await adminFetch<InvoiceDTO>(`/api/invoices/ledger/${saved.id}/issue`, {
          method: "POST",
        });
      }
      setInvoice(saved);
      setForm(formFromInvoice(saved, String(settings?.salesTaxRate ?? next.salesTaxRate)));
      if (!invoiceId) router.replace(`/admin/invoices/${saved.id}`);
      toast.success(
        issueAfter
          ? saved.kind === "SALES_TAX"
            ? "Sales tax invoice issued"
            : "Invoice issued without sales tax"
          : next.kind === "SALES_TAX"
            ? "Saved as a sales tax invoice"
            : "Saved without sales tax"
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the invoice");
      throw error;
    } finally {
      setBusy(false);
    }
  }

  async function chooseKind(kind: InvoiceKind) {
    if (readOnly) return;
    const previous = form;
    const next = {
      ...form,
      kind,
      applyFurtherTax: kind === "SALES_TAX" ? form.applyFurtherTax : false,
    };
    setForm(next);
    if (!invoiceId) return;
    try {
      await persist(next, false);
    } catch {
      setForm(previous);
    }
  }

  async function voidInvoice() {
    if (!invoiceId) return;
    setBusy(true);
    try {
      const saved = await adminFetch<InvoiceDTO>(`/api/invoices/ledger/${invoiceId}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: voidReason }),
      });
      setInvoice(saved);
      setForm(formFromInvoice(saved, String(settings?.salesTaxRate ?? "18")));
      toast.success("Invoice voided. The reference stays with this customer.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not void the invoice");
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!invoice) return;
    const res = await fetch(`/api/invoices/ledger/${invoice.id}/pdf`);
    if (!res.ok) {
      toast.error("Could not download the PDF");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${invoice.referenceNumber}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return <p className="text-sm text-[var(--muted)]">Opening invoice…</p>;
  }

  return (
    <div className="invoice-desk">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[11px] text-[var(--muted)]">
            <Link href="/admin/invoices" className="font-medium transition hover:text-[var(--accent)]">
              Invoice ledger
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--foreground)]">
              {invoice ? invoice.referenceNumber : "New invoice"}
            </span>
          </nav>
          <h1 className="display-font text-xl font-semibold leading-tight sm:text-2xl">
            {invoice ? invoice.referenceNumber : "New invoice"}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
            Switch between sales tax and commercial. After issue you can still correct lines; the reference stays with this customer.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {invoice?.orderId && (
              <Link href="/admin/orders" className="admin-chip">
                Order {invoice.orderNumber || "linked"}
              </Link>
            )}
            {invoice?.inquiryId && (
              <Link href="/admin/inquiries" className="admin-chip">
                Inquiry {invoice.inquirySubject || "linked"}
              </Link>
            )}
          </div>
        </div>
        {invoice && (
          <div className="flex flex-wrap gap-2">
            <Badge tone={invoice.status === "ISSUED" ? "success" : invoice.status === "VOID" ? "danger" : "warning"}>
              {invoice.status}
            </Badge>
            <Badge tone={invoice.kind === "SALES_TAX" ? "info" : "default"}>
              {invoice.kind === "SALES_TAX" ? "Sales tax" : "No sales tax"}
            </Badge>
          </div>
        )}
      </div>

      {invoice && (
        <div className="admin-glass px-2.5 py-2 text-xs">
          <p className="font-semibold">
            Locked to {invoice.party.name} · Customer {invoice.customerReference}
          </p>
          <p className="mt-1 text-[var(--muted)]">
            Kept until {formatInvoiceDate(invoice.retainUntil)}. This invoice number cannot be
            given to anyone else, including after it is voided.
          </p>
        </div>
      )}

      <div className="grid items-start gap-1.5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-1.5">
          <section className="admin-glass p-2">
            <h2 className="font-semibold">Sales tax</h2>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2" role="group" aria-label="Invoice tax type">
              <TaxChoice
                pressed={form.kind === "COMMERCIAL"}
                disabled={readOnly || busy}
                title="Without sales tax"
                detail="Commercial invoice. No sales tax is charged."
                onClick={() => void chooseKind("COMMERCIAL")}
              />
              <TaxChoice
                pressed={form.kind === "SALES_TAX"}
                disabled={readOnly || busy}
                title="Sales tax invoice"
                detail="One click adds sales tax and prints a sales tax invoice."
                onClick={() => void chooseKind("SALES_TAX")}
              />
            </div>
            {form.kind === "SALES_TAX" && (
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-1 block text-[var(--muted)]">Sales tax rate %</span>
                  <Input
                    inputMode="decimal"
                    value={form.salesTaxRate}
                    disabled={readOnly}
                    onChange={(event) => patch({ salesTaxRate: event.target.value })}
                  />
                </label>
                <label className="flex items-end gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={form.registered}
                    disabled={readOnly}
                    onChange={(event) =>
                      patch({
                        registered: event.target.checked,
                        applyFurtherTax: event.target.checked ? false : form.applyFurtherTax,
                      })
                    }
                  />
                  Buyer is sales-tax registered
                </label>
                {!form.registered && (
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={form.applyFurtherTax}
                      disabled={readOnly}
                      onChange={(event) => patch({ applyFurtherTax: event.target.checked })}
                    />
                    Add further tax for an unregistered buyer
                    {settings ? ` (${settings.furtherTaxRate}%)` : ""}
                  </label>
                )}
                {settings && (
                  <>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--muted)]">Nidus NTN</span>
                      <Input
                        value={settings.sellerNtn}
                        disabled={readOnly}
                        onChange={(event) => setSettings({ ...settings, sellerNtn: event.target.value })}
                      />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--muted)]">Nidus STRN</span>
                      <Input
                        value={settings.sellerStrn}
                        disabled={readOnly}
                        onChange={(event) => setSettings({ ...settings, sellerStrn: event.target.value })}
                      />
                    </label>
                    <p className="text-[10px] text-[var(--muted)] sm:col-span-2">
                      Optional. Saved for Nidus Trading and printed on the sales tax invoice when filled.
                    </p>
                  </>
                )}
              </div>
            )}
          </section>

          <section className="admin-glass grid gap-1.5 p-2 sm:grid-cols-[160px_1fr]">
            <label className="text-xs">
              <span className="mb-1 block font-semibold">Hidden charge %</span>
              <Input
                inputMode="decimal"
                value={form.hiddenChargePercent}
                disabled={readOnly}
                onChange={(event) => patch({ hiddenChargePercent: event.target.value })}
              />
              <span className="mt-1 block text-[10px] text-[var(--muted)]">
                Added on each product. The customer PDF shows the new price only.
              </span>
            </label>
            <label className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4"
                checked={form.systemGenerated}
                disabled={readOnly}
                onChange={(event) => patch({ systemGenerated: event.target.checked })}
              />
              <span>
                <span className="font-semibold">System generated and paid</span>
                <span className="mt-1 block text-[10px] text-[var(--muted)]">
                  Prints: this invoice is system generated and paid. Stamp and signature are not required.
                </span>
              </span>
            </label>
          </section>

          <section className="admin-glass p-2">
            <h2 className="text-sm font-semibold">Customer</h2>
            {!invoiceId && matches.length > 0 && !form.partyId && (
              <ul className="mt-3 overflow-hidden rounded-md border border-[var(--border)]">
                {matches.map((party) => (
                  <li key={party.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-black/[0.03] dark:hover:bg-white/5"
                      onClick={() => {
                        setMatches([]);
                        patch({
                          partyId: party.id,
                          customerReference: party.customerReference,
                          name: party.name,
                          company: party.company || "",
                          email: party.email || "",
                          phone: party.phone || "",
                          address: party.address,
                          city: party.city || "",
                          ntn: party.ntn || "",
                          strn: party.strn || "",
                          registered: party.registered,
                        });
                      }}
                    >
                      <span>
                        <span className="font-medium">{party.name}</span>
                        <span className="block text-xs text-[var(--muted)]">
                          {party.customerReference}
                          {party.ntn ? ` · NTN ${party.ntn}` : ""}
                          {party.phone ? ` · ${party.phone}` : ""}
                        </span>
                      </span>
                      <span className="text-xs text-[var(--accent)]">Use this customer</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {form.partyId && !invoiceId && (
              <p className="mt-2 text-xs text-[var(--muted)]">
                This invoice will use the saved customer reference. Changing the name, phone,
                email, or NTN starts a separate customer instead.
              </p>
            )}
            <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
              <Field label="Name">
                <Input
                  value={form.name}
                  disabled={readOnly || (identityLocked && Boolean(invoiceId))}
                  onChange={(event) =>
                    patch({
                      name: event.target.value,
                      partyId: invoiceId ? form.partyId : null,
                      customerReference: invoiceId ? form.customerReference : null,
                    })
                  }
                />
              </Field>
              <Field label="Company">
                <Input
                  value={form.company}
                  disabled={readOnly}
                  onChange={(event) => patch({ company: event.target.value })}
                />
              </Field>
              <Field label="Phone">
                <Input
                  value={form.phone}
                  disabled={readOnly || (identityLocked && Boolean(invoiceId))}
                  onChange={(event) =>
                    patch({
                      phone: event.target.value,
                      partyId: invoiceId ? form.partyId : null,
                      customerReference: invoiceId ? form.customerReference : null,
                    })
                  }
                />
              </Field>
              <Field label="Email">
                <Input
                  value={form.email}
                  disabled={readOnly || (identityLocked && Boolean(invoiceId))}
                  onChange={(event) =>
                    patch({
                      email: event.target.value,
                      partyId: invoiceId ? form.partyId : null,
                      customerReference: invoiceId ? form.customerReference : null,
                    })
                  }
                />
              </Field>
              <Field label="NTN">
                <Input
                  value={form.ntn}
                  disabled={readOnly || (identityLocked && Boolean(form.ntn) && Boolean(invoice?.party.ntn))}
                  onChange={(event) =>
                    patch({
                      ntn: event.target.value,
                      partyId: invoiceId ? form.partyId : null,
                      customerReference: invoiceId ? form.customerReference : null,
                    })
                  }
                />
              </Field>
              <Field label="STRN">
                <Input
                  value={form.strn}
                  disabled={readOnly}
                  onChange={(event) => patch({ strn: event.target.value })}
                />
              </Field>
              <Field label="Address">
                <Input
                  value={form.address}
                  disabled={readOnly}
                  onChange={(event) => patch({ address: event.target.value })}
                />
              </Field>
              <Field label="City">
                <Input
                  value={form.city}
                  disabled={readOnly}
                  onChange={(event) => patch({ city: event.target.value })}
                />
              </Field>
            </div>
          </section>

          <section className="admin-glass p-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Lines</h2>
              {!readOnly && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => patch({ items: [...form.items, blankLine()] })}
                >
                  Add line
                </Button>
              )}
            </div>
            <div className="mt-1.5 grid gap-1.5">
              {form.items.map((line, index) => (
                <div key={line.key} className="rounded-md border border-white/70 bg-white/40 p-1.5">
                  <div className="grid gap-2 sm:grid-cols-6">
                    <label className="text-sm sm:col-span-3">
                      <span className="mb-1 block text-xs text-[var(--muted)]">Description</span>
                      <Input
                        value={line.description}
                        disabled={readOnly}
                        onChange={(event) => patchLine(line.key, { description: event.target.value })}
                      />
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-[var(--muted)]">Qty</span>
                      <Input
                        inputMode="decimal"
                        value={line.quantity}
                        disabled={readOnly}
                        onChange={(event) => patchLine(line.key, { quantity: event.target.value })}
                      />
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-[var(--muted)]">Unit</span>
                      <select
                        className="admin-input"
                        value={line.unit}
                        disabled={readOnly}
                        onChange={(event) => patchLine(line.key, { unit: event.target.value })}
                      >
                        {UNITS.map((unit) => (
                          <option key={unit}>{unit}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-[var(--muted)]">Unit price</span>
                      <Input
                        inputMode="decimal"
                        value={line.unitPrice}
                        disabled={readOnly}
                        onChange={(event) => patchLine(line.key, { unitPrice: event.target.value })}
                      />
                      {num(form.hiddenChargePercent) > 0 && num(form.hiddenChargePercent) <= 100 && Number.isFinite(num(line.unitPrice)) && (
                        <span className="mt-1 block text-[10px] text-[var(--muted)]">
                          Customer sees {formatInvoiceMoney(upliftUnitPrice(num(line.unitPrice), num(form.hiddenChargePercent)))}
                        </span>
                      )}
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-[var(--muted)]">SKU</span>
                      <Input
                        value={line.sku}
                        disabled={readOnly}
                        onChange={(event) => patchLine(line.key, { sku: event.target.value })}
                      />
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-[var(--muted)]">HS code</span>
                      <Input
                        value={line.hsCode}
                        disabled={readOnly}
                        onChange={(event) => patchLine(line.key, { hsCode: event.target.value })}
                      />
                    </label>
                    <div className="flex items-end justify-between sm:col-span-4">
                      <p className="text-sm font-medium">Line {index + 1}</p>
                      {!readOnly && form.items.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            patch({ items: form.items.filter((item) => item.key !== line.key) })
                          }
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
              <Field label="Discount (PKR)">
                <Input
                  inputMode="decimal"
                  value={form.discount}
                  disabled={readOnly}
                  onChange={(event) => patch({ discount: event.target.value })}
                />
              </Field>
              <Field label="Shipping (PKR)">
                <Input
                  inputMode="decimal"
                  value={form.shipping}
                  disabled={readOnly}
                  onChange={(event) => patch({ shipping: event.target.value })}
                />
              </Field>
              <Field label="Customer PO / their reference">
                <Input
                  value={form.poNumber}
                  disabled={readOnly}
                  onChange={(event) => patch({ poNumber: event.target.value })}
                />
              </Field>
            </div>
            <label className="mt-3 block text-sm">
              <span className="mb-1 block text-[var(--muted)]">Notes</span>
              <Textarea
                value={form.notes}
                disabled={readOnly}
                onChange={(event) => patch({ notes: event.target.value })}
              />
            </label>
          </section>

          {!readOnly && invoice?.status === "ISSUED" && (
            <Button type="button" disabled={busy} onClick={() => void persist(form, false)}>
              {busy ? "Saving…" : "Save changes"}
            </Button>
          )}
          {!readOnly && invoice?.status !== "ISSUED" && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => void persist(form, false)}>
                {busy ? "Saving…" : "Save draft"}
              </Button>
              <Button type="button" disabled={busy} onClick={() => void persist(form, true)}>
                {form.kind === "SALES_TAX" ? "Issue sales tax invoice" : "Issue without sales tax"}
              </Button>
            </div>
          )}
          {invoice && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => void download()}>
                Download PDF
              </Button>
            </div>
          )}
          {invoice && invoice.status !== "VOID" && (
            <section className="admin-glass p-2">
              <h2 className="font-semibold">Void this invoice</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Voiding keeps the record and the reference with {invoice.party.name}. The number
                is not recycled.
              </p>
              <Textarea
                className="mt-3 min-h-[80px]"
                placeholder="Why this invoice is being voided"
                value={voidReason}
                onChange={(event) => setVoidReason(event.target.value)}
              />
              <Button
                type="button"
                variant="danger"
                className="mt-3"
                disabled={busy || voidReason.trim().length < 8}
                onClick={() => void voidInvoice()}
              >
                Void invoice
              </Button>
            </section>
          )}
          {invoice && invoice.events.length > 0 && (
            <section>
              <h2 className="font-semibold">Record</h2>
              <ol className="mt-2 space-y-2 text-sm">
                {invoice.events.map((event) => (
                  <li key={event.id} className="rounded-md border border-[var(--border)] px-3 py-2">
                    <p className="font-medium">{event.action}</p>
                    {event.detail && <p className="text-[var(--muted)]">{event.detail}</p>}
                    <p className="text-xs text-[var(--muted)]">
                      {formatInvoiceDateTime(event.createdAt)}
                      {event.actorEmail ? ` · ${event.actorEmail}` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        <div className="xl:sticky xl:top-4">
          <InvoicePreview {...preview} />
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[var(--muted)]">{label}</span>
      {children}
    </label>
  );
}

function TaxChoice({
  pressed,
  disabled,
  title,
  detail,
  onClick,
}: {
  pressed: boolean;
  disabled: boolean;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
        pressed
          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
          : "border-[var(--border)] bg-white/40 hover:border-[var(--accent)]"
      }`}
    >
      <span className="block font-semibold">{title}</span>
      <span className="mt-1 block text-xs text-[var(--muted)]">{detail}</span>
    </button>
  );
}

function buildBody(form: FormState, existing: boolean) {
  const customer = {
    name: form.name.trim(),
    company: form.company.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    address: form.address.trim(),
    city: form.city.trim(),
    ntn: form.ntn.trim(),
    strn: form.strn.trim(),
    registered: form.registered,
  };
  return {
    ...(existing || !form.partyId ? { customer } : { partyId: form.partyId }),
    items: form.items.map((line) => ({
      description: line.description.trim(),
      sku: line.sku.trim(),
      hsCode: line.hsCode.trim(),
      unit: line.unit,
      quantity: num(line.quantity),
      unitPrice: num(line.unitPrice),
    })),
    discount: num(form.discount || "0"),
    shipping: num(form.shipping || "0"),
    kind: form.kind,
    applyFurtherTax: form.kind === "SALES_TAX" && !form.registered && form.applyFurtherTax,
    salesTaxRate: num(form.salesTaxRate),
    buyerRegistered: form.registered,
    poNumber: form.poNumber.trim(),
    notes: form.notes.trim(),
    terms: form.terms.trim(),
    paymentDetails: form.paymentDetails.trim(),
    hiddenChargePercent: num(form.hiddenChargePercent || "0"),
    systemGenerated: form.systemGenerated,
  };
}

function buildPreview(form: FormState, settings: InvoiceSettingsDTO | null) {
  const rate = num(form.salesTaxRate);
  const hidden = num(form.hiddenChargePercent || "0");
  let error: string | null = null;
  let subtotal = 0;
  let discount = 0;
  let taxableAmount = 0;
  let salesTax = 0;
  let furtherTax = 0;
  let shipping = 0;
  let total = 0;
  let salesTaxRate = 0;
  let furtherTaxRate = 0;
  const items = form.items.map((line) => {
    const quantity = num(line.quantity);
    const basePrice = num(line.unitPrice);
    let unitPrice = Number.isFinite(basePrice) ? basePrice : 0;
    let lineTotal = 0;
    if (!error && line.description.trim() && Number.isFinite(quantity) && Number.isFinite(basePrice) && Number.isFinite(hidden)) {
      try {
        unitPrice = upliftUnitPrice(basePrice, hidden);
        lineTotal = fromPaisa(lineGrossPaisa(quantity, unitPrice));
      } catch (cause) {
        error = cause instanceof Error ? cause.message : "Check the line amounts.";
      }
    }
    return {
      description: line.description,
      hsCode: line.hsCode,
      unit: line.unit,
      quantity: Number.isFinite(quantity) ? quantity : 0,
      unitPrice,
      lineTotal,
    };
  });
  if (!error && items.every((item) => item.description.trim())) {
    try {
      const totals = computeTotals({
        items: items.map((item) => ({ quantity: item.quantity, unitPrice: item.unitPrice })),
        discount: num(form.discount || "0"),
        shipping: num(form.shipping || "0"),
        kind: form.kind,
        salesTaxRate: Number.isFinite(rate) ? rate : 0,
        furtherTaxRate: settings?.furtherTaxRate ?? 4,
        applyFurtherTax: form.applyFurtherTax,
        buyerRegistered: form.registered,
      });
      subtotal = totals.subtotal;
      discount = totals.discount;
      taxableAmount = totals.taxableAmount;
      salesTax = totals.salesTax;
      furtherTax = totals.furtherTax;
      shipping = totals.shipping;
      total = totals.total;
      salesTaxRate = totals.salesTaxRate;
      furtherTaxRate = totals.furtherTaxRate;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Check the invoice amounts.";
    }
  }
  return {
    referenceNumber: null as string | null,
    customerReference: form.customerReference,
    kind: form.kind,
    status: "DRAFT" as const,
    sellerNtn: settings?.sellerNtn || "",
    sellerStrn: settings?.sellerStrn || "",
    buyerName: form.name,
    buyerCompany: form.company,
    buyerEmail: form.email,
    buyerPhone: form.phone,
    buyerAddress: form.address,
    buyerCity: form.city,
    buyerNtn: form.ntn,
    buyerStrn: form.strn,
    buyerRegistered: form.registered,
    items,
    subtotal,
    discount,
    taxableAmount,
    salesTax,
    furtherTax,
    shipping,
    total,
    salesTaxRate,
    furtherTaxRate,
    poNumber: form.poNumber,
    notes: form.notes,
    error,
    retainUntil: null as string | null,
    systemGenerated: form.systemGenerated,
  };
}
