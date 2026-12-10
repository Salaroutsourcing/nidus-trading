"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin-fetch";
import { formatInvoiceMoney } from "@/lib/invoices/format";
import { INQUIRY_STATUSES } from "@/lib/constants";

type QuoteChip = { id: string; number: string; status: string; sellTotal: number };
type InquiryRow = {
  id: string;
  subject: string;
  message: string;
  status: string;
  productInterest: string;
  quantity: string;
  reply: string;
  createdAt: string;
  quotations: QuoteChip[];
};
type FileData = {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  inquiries: InquiryRow[];
};

export function CustomerFile({ customerId }: { customerId: string }) {
  const [file, setFile] = useState<FileData | null>(null);
  const [selected, setSelected] = useState("");
  const [reply, setReply] = useState("");

  async function load(prefer?: string) {
    const data = await adminFetch<FileData>(`/api/customers/${customerId}`);
    setFile(data);
    const next = data.inquiries.find((item) => item.id === (prefer || selected)) || data.inquiries[0];
    setSelected(next?.id || "");
    setReply(next?.reply || "");
  }

  useEffect(() => {
    void load().catch((error) => toast.error(error instanceof Error ? error.message : "Could not open customer"));
  }, [customerId]);

  const inquiry = file?.inquiries.find((item) => item.id === selected);

  async function makeQuotation() {
    if (!inquiry) return;
    try {
      const quote = await adminFetch<{ id: string; number: string }>("/api/quotations/from-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryId: inquiry.id }),
      });
      toast.success(`${quote.number} saved inside this inquiry`);
      await load(inquiry.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not make the quotation");
    }
  }

  async function setQuoteStatus(id: string, status: string) {
    try {
      await adminFetch(`/api/quotations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await load(inquiry?.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the quotation");
    }
  }

  async function makeInvoice(id: string) {
    try {
      const result = await adminFetch<{ invoiceId: string }>(`/api/quotations/${id}/invoice`, { method: "POST" });
      window.location.href = `/admin/invoices/${result.invoiceId}`;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the invoice");
    }
  }

  async function saveInquiry(status: string) {
    if (!inquiry) return;
    try {
      await adminFetch(`/api/inquiries/${inquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reply }),
      });
      toast.success("Inquiry saved");
      await load(inquiry.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    }
  }

  if (!file) return <p className="text-xs text-[var(--muted)]">Opening customer…</p>;

  return (
    <div className="space-y-2">
      <Link href="/admin/inquiries" className="text-[11px] text-[var(--muted)]">
        All customers
      </Link>
      <section className="admin-glass grid gap-2 p-2.5 sm:grid-cols-4">
        <Fact label="Customer" value={file.name} />
        <Fact label="Company" value={file.company || "—"} />
        <Fact label="Phone" value={file.phone || "—"} />
        <Fact label="Email" value={file.email || "—"} />
      </section>
      <div className="grid items-start gap-2 lg:grid-cols-[220px_1fr]">
        <div className="grid gap-1.5">
          {file.inquiries.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelected(item.id);
                setReply(item.reply);
              }}
              className={`admin-glass p-2 text-left ${item.id === selected ? "ring-1 ring-[var(--accent)]" : ""}`}
            >
              <p className="truncate text-xs font-semibold">{item.subject}</p>
              <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
                {item.status} · {item.quotations.length} quotes
              </p>
            </button>
          ))}
        </div>
        {inquiry && (
          <section className="admin-glass space-y-2 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">{inquiry.subject}</p>
                <p className="text-[11px] text-[var(--muted)]">
                  {[inquiry.productInterest, inquiry.quantity && `Qty ${inquiry.quantity}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <button type="button" className="admin-chip admin-chip-accent" onClick={() => void makeQuotation()}>
                Make quotation
              </button>
            </div>
            <p className="max-h-24 overflow-auto text-xs leading-5">{inquiry.message}</p>
            <div className="admin-private space-y-1.5">
              <p className="text-[11px] font-semibold">Quotations inside this inquiry</p>
              {inquiry.quotations.length === 0 ? (
                <p className="text-[11px] text-[var(--muted)]">None yet. Make one and it stays on this inquiry.</p>
              ) : (
                inquiry.quotations.map((quote) => (
                  <div key={quote.id} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-white/50 px-2 py-1.5 text-[11px] dark:bg-black/20">
                    <span className="font-semibold">{quote.number}</span>
                    <span>{quote.status}</span>
                    <span>{formatInvoiceMoney(quote.sellTotal)}</span>
                    <Link className="admin-chip" href={`/admin/quotations/${quote.id}`}>
                      Open
                    </Link>
                    {quote.status === "DRAFT" && (
                      <button type="button" className="admin-chip" onClick={() => void setQuoteStatus(quote.id, "SENT")}>
                        Mark sent
                      </button>
                    )}
                    {quote.status === "SENT" && (
                      <>
                        <button type="button" className="admin-chip" onClick={() => void setQuoteStatus(quote.id, "ACCEPTED")}>
                          Accepted
                        </button>
                        <button type="button" className="admin-chip" onClick={() => void setQuoteStatus(quote.id, "DECLINED")}>
                          Declined
                        </button>
                      </>
                    )}
                    {quote.status === "ACCEPTED" && (
                      <button type="button" className="admin-chip admin-chip-dark" onClick={() => void makeInvoice(quote.id)}>
                        Make invoice
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="grid gap-1.5 sm:grid-cols-[1fr_auto]">
              <textarea className="admin-input min-h-14" value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply kept on this inquiry" />
              <div className="flex flex-wrap gap-1">
                <button type="button" className="admin-chip admin-chip-dark" onClick={() => void saveInquiry("REPLIED")}>
                  Save reply
                </button>
                <select
                  className="admin-input w-auto"
                  value={inquiry.status}
                  onChange={(event) => void saveInquiry(event.target.value)}
                >
                  {INQUIRY_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">{label}</p>
      <p className="truncate text-xs font-semibold">{value}</p>
    </div>
  );
}
