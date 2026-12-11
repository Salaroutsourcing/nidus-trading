"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/page-header";
import {
  AdminListToolbar,
  AdminPagination,
  paginate,
} from "@/components/admin/list-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminFetch } from "@/lib/admin-fetch";
import { downloadCsv, toCsv } from "@/lib/admin-csv";
import { ADMIN_PAGE_SIZE, matchesQuery } from "@/lib/admin-list";
import { formatInvoiceMoney } from "@/lib/invoices/format";

type PartyRow = {
  id: string;
  customerReference: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  ntn: string;
  strn: string;
  registered: boolean;
  invoiceCount: number;
  referenceCount: number;
  latestInvoice: {
    id: string;
    referenceNumber: string;
    status: string;
    createdAt: string;
  } | null;
  updatedAt: string;
};

type PartyDetail = PartyRow & {
  createdAt: string;
  invoices: Array<{
    id: string;
    referenceNumber: string;
    kind: string;
    status: string;
    total: number;
    createdAt: string;
    issuedAt: string | null;
  }>;
  references: Array<{
    referenceNumber: string;
    lockedName: string;
    lockedNtn: string;
    allocatedAt: string;
    invoiceId: string;
  }>;
};

type LeadRow = {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  inquiries: number;
  quotations: number;
  latestSubject: string;
  latestStatus: string;
};

export default function AdminCustomersPage() {
  const [tab, setTab] = useState<"billing" | "leads">("billing");
  const [parties, setParties] = useState<PartyRow[]>([]);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [detail, setDetail] = useState<PartyDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function loadBilling(q = "") {
    setLoading(true);
    try {
      const data = await adminFetch<PartyRow[]>(
        `/api/invoices/ledger/parties${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`,
      );
      setParties(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load customers");
    } finally {
      setLoading(false);
    }
  }

  async function loadLeads(q = "") {
    setLoading(true);
    try {
      const data = await adminFetch<LeadRow[]>(
        `/api/customers${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`,
      );
      setLeads(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load inquiry leads");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBilling();
  }, []);

  useEffect(() => {
    setPage(0);
    setExpanded(null);
    setDetail(null);
  }, [tab, search]);

  useEffect(() => {
    const handle = setTimeout(() => {
      if (tab === "billing") void loadBilling(search);
      else void loadLeads(search);
    }, 250);
    return () => clearTimeout(handle);
  }, [search, tab]);

  async function openParty(id: string) {
    if (expanded === id) {
      setExpanded(null);
      setDetail(null);
      return;
    }
    setExpanded(id);
    setDetailLoading(true);
    try {
      const data = await adminFetch<PartyDetail>(
        `/api/invoices/ledger/parties?id=${encodeURIComponent(id)}`,
      );
      setDetail(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open customer file");
      setExpanded(null);
    } finally {
      setDetailLoading(false);
    }
  }

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) =>
      matchesQuery(
        `${lead.name} ${lead.company} ${lead.email} ${lead.phone} ${lead.latestSubject}`,
        search,
      ),
    );
  }, [leads, search]);

  const billingPage = paginate(parties, page, ADMIN_PAGE_SIZE);
  const leadsPage = paginate(filteredLeads, page, ADMIN_PAGE_SIZE);

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Customers"
        description="Billing parties hold locked invoice references and NTNs. Inquiry leads are storefront contacts linked to quotes."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={tab === "billing" ? parties.length === 0 : filteredLeads.length === 0}
              onClick={() => {
                if (tab === "billing") {
                  const csv = toCsv(
                    ["name", "company", "email", "phone", "ntn", "customerReference", "invoiceCount", "city"],
                    parties.map((party) => [
                      party.name,
                      party.company,
                      party.email,
                      party.phone,
                      party.ntn,
                      party.customerReference,
                      party.invoiceCount,
                      party.city,
                    ]),
                  );
                  downloadCsv(`billing-parties-${new Date().toISOString().slice(0, 10)}.csv`, csv);
                  return;
                }
                const csv = toCsv(
                  ["name", "company", "email", "phone", "inquiries", "quotations", "latestSubject", "latestStatus"],
                  filteredLeads.map((lead) => [
                    lead.name,
                    lead.company,
                    lead.email,
                    lead.phone,
                    lead.inquiries,
                    lead.quotations,
                    lead.latestSubject,
                    lead.latestStatus,
                  ]),
                );
                downloadCsv(`inquiry-leads-${new Date().toISOString().slice(0, 10)}.csv`, csv);
              }}
            >
              Export CSV
            </Button>
            {tab === "billing" ? (
              <Button asChild variant="outline">
                <Link href="/admin/invoices/new">New invoice</Link>
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href="/admin/inquiries">Open inquiries</Link>
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Customer type">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "billing"}
          className={`admin-chip ${tab === "billing" ? "admin-chip-dark" : ""}`}
          onClick={() => setTab("billing")}
        >
          Billing parties
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "leads"}
          className={`admin-chip ${tab === "leads" ? "admin-chip-dark" : ""}`}
          onClick={() => setTab("leads")}
        >
          Inquiry leads
        </button>
      </div>

      <AdminListToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "billing"
            ? "Search name, company, NTN, reference, phone…"
            : "Search inquiry lead name, company, email…"
        }
        resultLabel={
          loading
            ? undefined
            : tab === "billing"
              ? `${parties.length} part${parties.length === 1 ? "y" : "ies"}`
              : `${filteredLeads.length} lead${filteredLeads.length === 1 ? "" : "s"}`
        }
      />

      {loading ? (
        <p className="text-sm text-[var(--muted)]">Loading…</p>
      ) : tab === "billing" ? (
        parties.length === 0 ? (
          <div className="admin-glass p-6 text-center text-sm text-[var(--muted)]">
            No billing parties yet. Issuing an invoice creates a locked customer reference.
          </div>
        ) : (
          <>
            <div className="admin-glass overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                  <tr>
                    <th>Customer</th>
                    <th>NTN</th>
                    <th>Reference</th>
                    <th>Invoices</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {billingPage.slice.map((party) => {
                    const open = expanded === party.id;
                    return (
                      <Fragment key={party.id}>
                        <tr className="border-b border-[var(--border)]">
                          <td>
                            <div className="font-medium">{party.name}</div>
                            <div className="text-xs text-[var(--muted)]">
                              {[party.company, party.phone, party.email].filter(Boolean).join(" · ")}
                            </div>
                          </td>
                          <td>{party.ntn || "—"}</td>
                          <td className="font-medium">{party.customerReference}</td>
                          <td>
                            {party.invoiceCount}
                            {party.latestInvoice ? (
                              <div className="text-xs text-[var(--muted)]">
                                Latest {party.latestInvoice.referenceNumber}
                              </div>
                            ) : null}
                          </td>
                          <td>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void openParty(party.id)}
                            >
                              {open ? "Hide" : "History"}
                            </Button>
                          </td>
                        </tr>
                        {open ? (
                          <tr className="border-b border-[var(--border)] bg-white/35">
                            <td colSpan={5} className="!py-3">
                              {detailLoading || !detail || detail.id !== party.id ? (
                                <p className="text-sm text-[var(--muted)]">Loading file…</p>
                              ) : (
                                <div className="space-y-3">
                                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                                    <p>
                                      <span className="text-[var(--muted)]">Address: </span>
                                      {detail.address}
                                      {detail.city ? `, ${detail.city}` : ""}
                                    </p>
                                    <p>
                                      <span className="text-[var(--muted)]">STRN: </span>
                                      {detail.strn || "—"}
                                      {detail.registered ? " · Registered" : ""}
                                    </p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                                      Invoices
                                    </h3>
                                    {detail.invoices.length === 0 ? (
                                      <p className="mt-1 text-sm text-[var(--muted)]">No invoices.</p>
                                    ) : (
                                      <ul className="mt-1 space-y-1">
                                        {detail.invoices.map((invoice) => (
                                          <li key={invoice.id} className="flex flex-wrap items-center gap-2 text-sm">
                                            <Link
                                              href={`/admin/invoices/${invoice.id}`}
                                              className="font-medium text-[var(--accent)]"
                                            >
                                              {invoice.referenceNumber}
                                            </Link>
                                            <Badge>{invoice.status}</Badge>
                                            <span className="text-[var(--muted)]">{invoice.kind}</span>
                                            <span>{formatInvoiceMoney(invoice.total)}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                                      Locked references
                                    </h3>
                                    {detail.references.length === 0 ? (
                                      <p className="mt-1 text-sm text-[var(--muted)]">No locked references yet.</p>
                                    ) : (
                                      <ul className="mt-1 space-y-1 text-sm">
                                        {detail.references.map((row) => (
                                          <li key={row.referenceNumber}>
                                            <Link
                                              href={`/admin/invoices/${row.invoiceId}`}
                                              className="font-medium text-[var(--accent)]"
                                            >
                                              {row.referenceNumber}
                                            </Link>
                                            <span className="text-[var(--muted)]">
                                              {" "}
                                              · {row.lockedName}
                                              {row.lockedNtn ? ` · NTN ${row.lockedNtn}` : ""}
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                </div>
                              )}
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <AdminPagination
              page={billingPage.page}
              pageCount={billingPage.pageCount}
              onPageChange={setPage}
              total={parties.length}
              pageSize={ADMIN_PAGE_SIZE}
            />
          </>
        )
      ) : filteredLeads.length === 0 ? (
        <div className="admin-glass p-6 text-center text-sm text-[var(--muted)]">
          No inquiry leads yet.
        </div>
      ) : (
        <>
          <div className="admin-glass overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th>Lead</th>
                  <th>Contact</th>
                  <th>Inquiries</th>
                  <th>Latest</th>
                </tr>
              </thead>
              <tbody>
                {leadsPage.slice.map((lead) => (
                  <tr key={lead.id} className="border-b border-[var(--border)]">
                    <td>
                      <div className="font-medium">{lead.name}</div>
                      <div className="text-xs text-[var(--muted)]">{lead.company || "—"}</div>
                    </td>
                    <td>
                      <div>{lead.email || "—"}</div>
                      <div className="text-xs text-[var(--muted)]">{lead.phone || ""}</div>
                    </td>
                    <td>
                      {lead.inquiries} inq · {lead.quotations} quotes
                    </td>
                    <td>
                      <div className="truncate max-w-[14rem]">{lead.latestSubject || "—"}</div>
                      {lead.latestStatus ? <Badge>{lead.latestStatus}</Badge> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination
            page={leadsPage.page}
            pageCount={leadsPage.pageCount}
            onPageChange={setPage}
            total={filteredLeads.length}
            pageSize={ADMIN_PAGE_SIZE}
          />
        </>
      )}
    </div>
  );
}
