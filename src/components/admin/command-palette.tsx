"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ScrollText, Search, ShoppingBag } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";

type Hit = {
  id: string;
  label: string;
  detail: string;
  href: string;
};

type SearchResult = {
  orders: Hit[];
  quotations: Hit[];
  invoices: Hit[];
};

const empty: SearchResult = { orders: [], quotations: [], invoices: [] };

/** Global ⌘K / Ctrl+K jump to order, quotation, or invoice. */
export function AdminCommandPalette() {
  const router = useRouter();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult>(empty);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(empty);
      setActive(0);
      return;
    }
    const handle = window.setTimeout(() => {
      if (query.trim().length < 2) {
        setResults(empty);
        setLoading(false);
        return;
      }
      setLoading(true);
      void adminFetch<SearchResult>(`/api/admin/search?q=${encodeURIComponent(query.trim())}`)
        .then((data) => {
          setResults(data);
          setActive(0);
        })
        .catch(() => setResults(empty))
        .finally(() => setLoading(false));
    }, 180);
    return () => window.clearTimeout(handle);
  }, [open, query]);

  const flat = useMemo(() => {
    return [
      ...results.orders.map((hit) => ({ ...hit, group: "Orders", icon: ShoppingBag })),
      ...results.quotations.map((hit) => ({ ...hit, group: "Quotations", icon: ScrollText })),
      ...results.invoices.map((hit) => ({ ...hit, group: "Invoices", icon: FileText })),
    ];
  }, [results]);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-[rgba(15,30,48,0.42)] p-4 pt-[12vh] backdrop-blur-[2px]">
      <button
        type="button"
        aria-label="Close search"
        className="absolute inset-0"
        onClick={() => setOpen(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="admin-glass relative z-[81] w-full max-w-xl overflow-hidden shadow-xl"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2.5">
          <Search className="h-4 w-4 text-[var(--muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((value) => Math.min(value + 1, Math.max(flat.length - 1, 0)));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((value) => Math.max(value - 1, 0));
              } else if (event.key === "Enter" && flat[active]) {
                event.preventDefault();
                go(flat[active].href);
              }
            }}
            placeholder="Jump to order, quotation, or invoice…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--muted)]"
            aria-labelledby={titleId}
          />
          <kbd className="hidden rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--muted)] sm:inline">
            esc
          </kbd>
        </div>
        <p id={titleId} className="sr-only">
          Admin command palette
        </p>
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {query.trim().length < 2 ? (
            <p className="px-2 py-6 text-center text-sm text-[var(--muted)]">
              Type at least 2 characters. Search order #, quote #, invoice reference, or customer.
            </p>
          ) : loading ? (
            <p className="px-2 py-6 text-center text-sm text-[var(--muted)]">Searching…</p>
          ) : flat.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-[var(--muted)]">No matches.</p>
          ) : (
            <ul className="space-y-0.5">
              {flat.map((hit, index) => (
                <li key={`${hit.group}-${hit.id}`}>
                  <button
                    type="button"
                    className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                      index === active
                        ? "bg-[var(--accent-soft)] text-[var(--foreground)]"
                        : "hover:bg-white/55"
                    }`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(hit.href)}
                  >
                    <hit.icon className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
                    <span className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                        {hit.group}
                      </span>
                      <span className="block font-medium">{hit.label}</span>
                      <span className="block truncate text-xs text-[var(--muted)]">{hit.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
