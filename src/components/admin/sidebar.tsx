"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  FileText,
  FolderTree,
  ImageIcon,
  LayoutDashboard,
  ScrollText,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  ShoppingBag,
  Newspaper,
  Warehouse,
  X,
  FileDown,
  Users,
  Settings,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

type NavLink = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
};

type NavGroup = {
  label?: string;
  links: NavLink[];
};

const groups: NavGroup[] = [
  {
    links: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true }],
  },
  {
    label: "Catalog",
    links: [
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/inventory", label: "Inventory", icon: Warehouse },
      { href: "/admin/media", label: "Media library", icon: ImageIcon },
    ],
  },
  {
    label: "Sales",
    links: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
      { href: "/admin/inquiries", label: "Inquiries", icon: MessageSquare },
      { href: "/admin/customers", label: "Customers", icon: Users },
      { href: "/admin/quotations", label: "Quotations", icon: ScrollText },
      { href: "/admin/invoices", label: "Invoice ledger", icon: FileText, exact: true },
      {
        href: "/admin/invoices/orders",
        label: "Quote order PDFs",
        icon: FileDown,
      },
    ],
  },
  {
    label: "Content",
    links: [{ href: "/admin/blog", label: "Blog", icon: Newspaper }],
  },
  {
    label: "Ops",
    links: [{ href: "/admin/settings", label: "Settings", icon: Settings }],
  },
];

const INVOICE_LEDGER_RESERVED = new Set(["orders", "new"]);

function linkActive(pathname: string, link: NavLink) {
  if (link.exact) {
    // Invoice ledger: /admin/invoices, /admin/invoices/new, /admin/invoices/[id]
    // but never /admin/invoices/orders (separate nav item).
    if (link.href === "/admin/invoices") {
      if (pathname === "/admin/invoices" || pathname === "/admin/invoices/new") return true;
      const match = pathname.match(/^\/admin\/invoices\/([^/]+)$/);
      return Boolean(match && !INVOICE_LEDGER_RESERVED.has(match[1]));
    }
    return pathname === link.href;
  }
  return pathname === link.href || pathname.startsWith(`${link.href}/`);
}

function BrandMark() {
  return (
    <Link href="/admin" className="admin-brand flex items-center gap-2.5 px-1">
      <Logo variant="mark" linked={false} className="h-9 w-auto shrink-0" />
      <span className="min-w-0 leading-tight">
        <span className="display-font block text-base font-semibold tracking-tight">
          Nidus Ops
        </span>
        <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
          Trading desk
        </span>
      </span>
    </Link>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const nav = (
    <>
      <BrandMark />
      <nav className="mt-4 flex flex-1 flex-col gap-3 overflow-y-auto">
        {groups.map((group, index) => (
          <div key={group.label ?? `group-${index}`} className="flex flex-col gap-0.5">
            {group.label ? (
              <p className="admin-nav-group px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
                {group.label}
              </p>
            ) : null}
            {group.links.map((link) => {
              const active = linkActive(pathname, link);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "admin-nav-link flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[var(--muted)] transition",
                    "hover:bg-white/55 hover:text-[var(--foreground)]",
                    active &&
                      "bg-[var(--accent-soft)] text-[var(--foreground)] shadow-[inset_0_0_0_1px_rgba(230,126,34,0.22)]",
                  )}
                >
                  <link.icon className="h-4 w-4 shrink-0 opacity-80" />
                  <span className="truncate">{link.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <button
        type="button"
        className="mt-3 hidden rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium text-[var(--muted)] transition hover:bg-white/55 hover:text-[var(--foreground)] sm:block"
        onClick={() => window.dispatchEvent(new Event("nidus-admin-palette"))}
      >
        Jump · ⌘K / Ctrl+K
      </button>
      <Button
        variant="outline"
        className="mt-2 justify-start"
        onClick={() => signOut({ callbackUrl: "/admin/login" })}
      >
        <LogOut className="h-4 w-4" />
        Sign out
      </Button>
    </>
  );

  return (
    <>
      <div className="admin-glass sticky top-2 z-40 mx-2 flex items-center justify-between px-3 py-2 lg:hidden">
        <BrandMark />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-40 bg-[rgba(15,30,48,0.42)] backdrop-blur-[2px] lg:hidden"
            onClick={() => setOpen(false)}
          />
          <aside className="admin-glass fixed inset-y-2 left-2 z-50 flex w-72 max-w-[88vw] flex-col overflow-y-auto p-3 lg:hidden">
            {nav}
          </aside>
        </>
      ) : null}

      <aside className="admin-glass sticky top-3 m-3 hidden h-[calc(100vh-1.5rem)] w-56 shrink-0 flex-col p-3 lg:flex">
        {nav}
      </aside>
    </>
  );
}
