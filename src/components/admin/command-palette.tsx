"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  FolderTree,
  ImageIcon,
  LayoutDashboard,
  Newspaper,
  Package,
  ScrollText,
  Search,
  Settings,
  ShoppingBag,
  Users,
  Warehouse,
  MessageSquare,
} from "lucide-react";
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

const PAGE_SHORTCUTS: Array<{
  id: string;
  label: string;
  detail: string;
  href: string;
  keywords: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "dash", label: "Dashboard", detail: "Ops snapshot", href: "/admin", keywords: "home overview", icon: LayoutDashboard },
  { id: "products", label: "Products", detail: "Catalog", href: "/admin/products", keywords: "sku catalog stock", icon: Package },
  { id: "categories", label: "Categories", detail: "Merchandising", href: "/admin/categories", keywords: "folder featured", icon: FolderTree },
  { id: "inventory", label: "Inventory", detail: "Low stock & bulk", href: "/admin/inventory", keywords: "stock warehouse", icon: Warehouse },
  { id: "media", label: "Media library", detail: "R2 images", href: "/admin/media", keywords: "photos upload blog cover", icon: ImageIcon },
  { id: "orders", label: "Orders", detail: "Quote requests", href: "/admin/orders", keywords: "rfq", icon: ShoppingBag },
  { id: "inquiries", label: "Inquiries", detail: "Leads", href: "/admin/inquiries", keywords: "contact lead", icon: MessageSquare },
  { id: "customers", label: "Customers", detail: "Billing parties & leads", href: "/admin/customers", keywords: "ntn party", icon: Users },
  { id: "quotations", label: "Quotations", detail: "Margin desk", href: "/admin/quotations", keywords: "quote", icon: ScrollText },
  { id: "invoices", label: "Invoice ledger", detail: "Sales tax invoices", href: "/admin/invoices", keywords: "invoice tax sti", icon: FileText },
  { id: "order-pdfs", label: "Quote order PDFs", detail: "One-off priced PDFs", href: "/admin/invoices/orders", keywords: "pdf commercial", icon: FileText },
  { id: "blog", label: "Blog", detail: "Content", href: "/admin/blog", keywords: "article post", icon: Newspaper },
  { id: "settings", label: "Settings", detail: "Tax identity", href: "/admin/settings", keywords: "ntn strn terms", icon: Settings },
];

/** Global ⌘K / Ctrl+K jump — pages + order/quote/invoice records. */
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
    function onOpen() {
      setOpen(true);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("nidus-admin-palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("nidus-admin-palette", onOpen);
    };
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

  const pages = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? PAGE_SHORTCUTS
      : PAGE_SHORTCUTS.filter((page) =>
          `${page.label} ${page.detail} ${page.keywords}`.toLowerCase().includes(q),
        );
    return list.map((page) => ({
      id: page.id,
      label: page.label,
      detail: page.detail,
      href: page.href,
      group: "Go to",
      icon: page.icon,
    }));
  }, [query]);

  const flat = useMemo(() => {
    const records = [
      ...results.orders.map((hit) => ({ ...hit, group: "Orders", icon: ShoppingBag })),
      ...results.quotations.map((hit) => ({ ...hit, group: "Quotations", icon: ScrollText })),
      ...results.invoices.map((hit) => ({ ...hit, group: "Invoices", icon: FileText })),
    ];
    return [...pages, ...records];
  }, [pages, results]);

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
            placeholder="Go to a page, or search order / quote / invoice…"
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
          {loading && query.trim().length >= 2 ? (
            <p className="px-2 py-3 text-center text-sm text-[var(--muted)]">Searching records…</p>
          ) : null}
          {flat.length === 0 ? (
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
