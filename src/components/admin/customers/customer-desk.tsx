"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { adminFetch } from "@/lib/admin-fetch";
import { toast } from "sonner";

type CustomerCard = {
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

export function CustomerDesk() {
  const [rows, setRows] = useState<CustomerCard[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(search = q) {
    setLoading(true);
    try {
      const data = await adminFetch<CustomerCard[]>(`/api/customers?q=${encodeURIComponent(search)}`);
      setRows(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load customers");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load("");
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="display-font text-xl font-semibold">Customers</h1>
          <p className="text-[11px] text-[var(--muted)]">
            Same phone number, or the same company when there is no phone, keeps every inquiry together.
          </p>
        </div>
        <form
          className="flex gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            void load(q);
          }}
        >
          <input
            className="admin-input w-52"
            placeholder="Phone, company, name"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
          <button className="admin-chip admin-chip-dark" type="submit">
            Find
          </button>
        </form>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="admin-glass p-2">
          <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Customers</p>
          <p className="text-lg font-semibold leading-none">{rows.length}</p>
        </div>
        <div className="admin-glass p-2">
          <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Inquiries</p>
          <p className="text-lg font-semibold leading-none">{rows.reduce((sum, row) => sum + row.inquiries, 0)}</p>
        </div>
        <div className="admin-glass p-2">
          <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Quotations</p>
          <p className="text-lg font-semibold leading-none">{rows.reduce((sum, row) => sum + row.quotations, 0)}</p>
        </div>
      </div>
      {loading ? (
        <p className="text-xs text-[var(--muted)]">Loading customers…</p>
      ) : rows.length === 0 ? (
        <p className="admin-glass p-3 text-xs text-[var(--muted)]">No customers yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((row) => (
            <Link key={row.id} href={`/admin/inquiries/${row.id}`} className="admin-glass block p-2.5 hover:border-[var(--accent)]">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-sm font-semibold">{row.company || row.name}</p>
                <span className="admin-chip">{row.latestStatus || "NEW"}</span>
              </div>
              <p className="truncate text-[11px] text-[var(--muted)]">
                {row.company ? row.name : row.email}
                {row.phone ? ` · ${row.phone}` : ""}
              </p>
              <p className="mt-1 truncate text-[11px]">{row.latestSubject}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-[var(--muted)]">
                {row.inquiries} inquiries · {row.quotations} quotations
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
