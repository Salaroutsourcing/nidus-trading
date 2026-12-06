"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminFetch } from "@/lib/admin-fetch";
import { formatInvoiceDate, formatInvoiceMoney } from "@/lib/invoices/format";
import type { InvoiceKind } from "@/lib/invoices/totals";
import type {
  InvoiceDTO,
  InvoiceSettingsDTO,
  InvoiceSummary,
  ReferenceRegisterRow,
} from "@/lib/invoices/types";

type ListResponse = {
  invoices: InvoiceDTO[];
  nextCursor: string | null;
  summary: InvoiceSummary;
  years: number[];
};

type OrderRow = {
  id: string;
  orderNumber: string;
  customerName: string;
  total: number;
  status: string;
};

export function InvoiceLedger() {
  const router = useRouter();
  const [tab, setTab] = useState<"invoices" | "register" | "settings">("invoices");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [year, setYear] = useState("all");
  const [list, setList] = useState<ListResponse | null>(null);
  const [register, setRegister] = useState<ReferenceRegisterRow[]>([]);
  const [settings, setSettings] = useState<InvoiceSettingsDTO | null>(null);
  const [salesTaxRate, setSalesTaxRate] = useState("18");
  const [furtherTaxRate, setFurtherTaxRate] = useState("4");
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadInvoices(cursor?: string) {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (kind) params.set("kind", kind);
    if (status) params.set("status", status);
    if (year) params.set("year", year);
    if (cursor) params.set("cursor", cursor);
    const data = await adminFetch<ListResponse>(`/api/invoices/ledger?${params.toString()}`);
    setList((current) =>
      cursor && current
        ? { ...data, invoices: [...current.invoices, ...data.invoices] }
        : data
    );
  }

  async function loadRegister() {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (year) params.set("year", year);
    setRegister(
      await adminFetch<ReferenceRegisterRow[]>(`/api/invoices/ledger/register?${params.toString()}`)
    );
  }

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      setLoading(true);
      try {
        const [nextSettings, nextOrders] = await Promise.all([
          adminFetch<InvoiceSettingsDTO>("/api/invoices/ledger/settings"),
          adminFetch<OrderRow[]>("/api/orders"),
        ]);
        if (cancelled) return;
        setSettings(nextSettings);
        setSalesTaxRate(String(nextSettings.salesTaxRate));
        setFurtherTaxRate(String(nextSettings.furtherTaxRate));
        setOrders(Array.isArray(nextOrders) ? nextOrders.slice(0, 12) : []);
        await loadInvoices();
      } catch (error) {
        if (!cancelled) toast.error(error instanceof Error ? error.message : "Could not load invoices");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
    // Initial load only. Filters use the search button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function search() {
    setLoading(true);
    try {
      if (tab === "register") await loadRegister();
      else await loadInvoices();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not search invoices");
    } finally {
      setLoading(false);
    }
  }

  async function switchTax(invoice: InvoiceDTO) {
    const mode: InvoiceKind = invoice.kind === "SALES_TAX" ? "COMMERCIAL" : "SALES_TAX";
    setBusyId(invoice.id);
    try {
      const saved = await adminFetch<InvoiceDTO>(`/api/invoices/ledger/${invoice.id}/tax`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      setList((current) =>
        current
          ? {
              ...current,
              invoices: current.invoices.map((row) => (row.id === saved.id ? saved : row)),
            }
          : current
      );
      toast.success(
        mode === "SALES_TAX"
          ? `${saved.referenceNumber} is now a sales tax invoice.`
          : `${saved.referenceNumber} no longer charges sales tax.`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change the tax type");
    } finally {
      setBusyId(null);
    }
  }

  async function download(invoice: InvoiceDTO) {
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

  async function fromOrder(orderId: string) {
    setBusyId(orderId);
    try {
      const invoice = await adminFetch<InvoiceDTO>("/api/invoices/ledger/from-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      router.push(`/admin/invoices/${invoice.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start that invoice");
    } finally {
      setBusyId(null);
    }
  }

  async function saveSettings() {
    if (!settings) return;
    setBusyId("settings");
    try {
      const saved = await adminFetch<InvoiceSettingsDTO>("/api/invoices/ledger/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          salesTaxRate: Number(salesTaxRate),
          furtherTaxRate: Number(furtherTaxRate),
        }),
      });
      setSettings(saved);
      setSalesTaxRate(String(saved.salesTaxRate));
      setFurtherTaxRate(String(saved.furtherTaxRate));
      toast.success("Invoice settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings");
    } finally {
      setBusyId(null);
    }
  }

  const summary = list?.summary;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display-font text-3xl font-semibold">Invoices</h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
            Premium sales-tax and commercial invoices for Nidus Trading. Every reference is
            saved with one customer for at least 10 years and is never issued to anyone else.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/admin/invoices/new">New invoice</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/invoices/orders">Quote order PDFs</Link>
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Issued" value={String(summary?.issued ?? 0)} />
        <Stat label="Drafts" value={String(summary?.drafts ?? 0)} />
        <Stat label="Sales tax collected" value={formatInvoiceMoney(summary?.salesTaxCollected ?? 0)} />
        <Stat label="Issued without sales tax" value={formatInvoiceMoney(summary?.commercialTotal ?? 0)} />
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <TabButton active={tab === "invoices"} onClick={() => setTab("invoices")}>
          Invoices
        </TabButton>
        <TabButton
          active={tab === "register"}
          onClick={() => {
            setTab("register");
            void loadRegister().catch((error) =>
              toast.error(error instanceof Error ? error.message : "Could not load the register")
            );
          }}
        >
          Reference register
        </TabButton>
        <TabButton active={tab === "settings"} onClick={() => setTab("settings")}>
          Seller tax settings
        </TabButton>
      </div>

      {tab !== "settings" && (
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]">
          <Input
            placeholder="Search reference, customer, NTN, phone"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void search();
            }}
          />
          <Select value={kind} onChange={setKind} ariaLabel="Tax type">
            <option value="">All tax types</option>
            <option value="SALES_TAX">Sales tax</option>
            <option value="COMMERCIAL">Without sales tax</option>
          </Select>
          <Select value={status} onChange={setStatus} ariaLabel="Status">
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ISSUED">Issued</option>
            <option value="VOID">Void</option>
          </Select>
          <Select value={year} onChange={setYear} ariaLabel="Year">
            <option value="all">All years</option>
            {(list?.years || []).map((value) => (
              <option key={value} value={String(value)}>
                {value}
              </option>
            ))}
          </Select>
          <Button type="button" variant="secondary" onClick={() => void search()}>
            Search
          </Button>
        </div>
      )}

      {tab === "invoices" && (
        <div className="mt-4 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]">
          {loading ? (
            <p className="p-6 text-sm text-[var(--muted)]">Loading invoices…</p>
          ) : !list || list.invoices.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-semibold">No invoices yet</p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Create one, then switch it to a sales tax invoice in one click — or leave it
                without sales tax.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Reference</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Total</th>
                    <th className="px-4 py-3 font-medium">Kept until</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {list.invoices.map((invoice) => (
                    <tr key={invoice.id} className="border-b border-[var(--border)] last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold">{invoice.referenceNumber}</p>
                        <p className="text-xs text-[var(--muted)]">{invoice.customerReference}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{invoice.party.name}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {invoice.party.ntn ? `NTN ${invoice.party.ntn}` : invoice.party.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <Badge tone={invoice.kind === "SALES_TAX" ? "info" : "default"}>
                            {invoice.kind === "SALES_TAX" ? "Sales tax" : "No sales tax"}
                          </Badge>
                          <Badge
                            tone={
                              invoice.status === "ISSUED"
                                ? "success"
                                : invoice.status === "VOID"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {invoice.status}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium">{formatInvoiceMoney(invoice.total)}</td>
                      <td className="px-4 py-3 text-xs">{formatInvoiceDate(invoice.retainUntil)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/admin/invoices/${invoice.id}`}>Open</Link>
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => void download(invoice)}>
                            PDF
                          </Button>
                          {invoice.status === "DRAFT" && (
                            <Button
                              size="sm"
                              disabled={busyId === invoice.id}
                              onClick={() => void switchTax(invoice)}
                            >
                              {invoice.kind === "SALES_TAX" ? "Remove sales tax" : "Make sales tax"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {list?.nextCursor && (
            <div className="border-t border-[var(--border)] p-3">
              <Button variant="outline" size="sm" onClick={() => void loadInvoices(list.nextCursor || undefined)}>
                Load more
              </Button>
            </div>
          )}
        </div>
      )}

      {tab === "register" && (
        <div className="mt-4 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]">
          <p className="border-b border-[var(--border)] px-4 py-3 text-sm text-[var(--muted)]">
            Each reference below is permanently assigned to the customer shown. Finished and
            voided numbers stay here and are never given to another person.
          </p>
          {register.length === 0 ? (
            <p className="p-6 text-sm text-[var(--muted)]">No references saved yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Invoice reference</th>
                    <th className="px-4 py-3 font-medium">Locked to</th>
                    <th className="px-4 py-3 font-medium">Customer reference</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Kept until</th>
                  </tr>
                </thead>
                <tbody>
                  {register.map((row) => (
                    <tr key={row.referenceNumber} className="border-b border-[var(--border)] last:border-0">
                      <td className="px-4 py-3 font-mono font-semibold">
                        <Link href={`/admin/invoices/${row.invoiceId}`} className="hover:text-[var(--accent)]">
                          {row.referenceNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <p>{row.lockedName}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {[row.lockedNtn ? `NTN ${row.lockedNtn}` : null, row.lockedPhone]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{row.customerReference}</td>
                      <td className="px-4 py-3">
                        {row.kind === "SALES_TAX" ? "Sales tax" : "No sales tax"} · {row.status}
                      </td>
                      <td className="px-4 py-3 text-xs">{formatInvoiceDate(row.retainUntil)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "settings" && settings && (
        <section className="mt-4 max-w-2xl rounded-md border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-semibold">Nidus Trading tax identity</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            These details print on every sales tax invoice and are frozen on the document when
            you issue it. Confirm the rates against your current registration before issuing.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block text-[var(--muted)]">Seller NTN</span>
              <Input
                value={settings.sellerNtn}
                onChange={(event) => setSettings({ ...settings, sellerNtn: event.target.value })}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-[var(--muted)]">Seller STRN</span>
              <Input
                value={settings.sellerStrn}
                onChange={(event) => setSettings({ ...settings, sellerStrn: event.target.value })}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-[var(--muted)]">Sales tax rate %</span>
              <Input
                inputMode="decimal"
                value={salesTaxRate}
                onChange={(event) => setSalesTaxRate(event.target.value)}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-[var(--muted)]">Further tax rate %</span>
              <Input
                inputMode="decimal"
                value={furtherTaxRate}
                onChange={(event) => setFurtherTaxRate(event.target.value)}
              />
            </label>
          </div>
          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Payment details</span>
            <Textarea
              value={settings.paymentDetails}
              onChange={(event) => setSettings({ ...settings, paymentDetails: event.target.value })}
            />
          </label>
          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Default terms</span>
            <Textarea
              value={settings.defaultTerms}
              onChange={(event) => setSettings({ ...settings, defaultTerms: event.target.value })}
            />
          </label>
          <Button className="mt-3" disabled={busyId === "settings"} onClick={() => void saveSettings()}>
            Save settings
          </Button>
        </section>
      )}

      {tab === "invoices" && orders.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Start from a quote order</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            This copies the customer and lines into the ledger and assigns a reference that stays
            with that customer. It starts without sales tax — switch it in one click if you need
            a sales tax invoice.
          </p>
          <ul className="mt-3 divide-y divide-[var(--border)] overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]">
            {orders.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{order.orderNumber}</p>
                  <p className="text-[var(--muted)]">
                    {order.customerName} · {order.status}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === order.id}
                  onClick={() => void fromOrder(order.id)}
                >
                  Create kept invoice
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4">
      <p className="text-xs uppercase tracking-wider text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-xl font-bold">{value}</p>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-3 py-2 text-sm font-semibold ${
        active ? "bg-[var(--accent-soft)] text-[var(--foreground)]" : "text-[var(--muted)]"
      }`}
    >
      {children}
    </button>
  );
}

function Select({
  value,
  onChange,
  ariaLabel,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  children: ReactNode;
}) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-11 rounded-xl border border-[var(--border)] bg-white/40 px-3 text-sm dark:bg-white/5"
    >
      {children}
    </select>
  );
}
