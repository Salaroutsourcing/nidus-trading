"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ClipboardList, Menu, Search, User, X } from "lucide-react";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { COMPANY, NAV_LINKS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useCart } from "@/store/cart";
import { ThemeToggle } from "@/components/layout/theme-toggle";

type Category = { id: string; name: string; slug: string };

function HeaderInner({ categories = [] }: { categories?: Category[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const totalItems = useCart((s) => s.totalItems());
  const cartReady = useCart((s) => s.hydrated);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const activeCategory = searchParams.get("category");

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const query = q.trim();
    router.push(query ? `/products?q=${encodeURIComponent(query)}` : "/products");
  }

  const searchField = (
    <form onSubmit={onSearch} className="flex min-w-0 flex-1 overflow-hidden rounded-md">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search part, SKU, or brand"
        aria-label="Search products"
        className="h-10 min-w-0 flex-1 bg-white px-3 text-sm text-[#131921] outline-none placeholder:text-[#5c6b7a]"
      />
      <button
        type="submit"
        className="inline-flex h-10 items-center gap-1 bg-[var(--accent)] px-3 text-sm font-bold text-[#131921] hover:bg-[var(--accent-hover)]"
      >
        <Search className="h-4 w-4" />
        <span className="hidden sm:inline">Search</span>
      </button>
    </form>
  );

  return (
    <div>
    <header className="sticky top-0 z-50 bg-[#131921] text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2 md:gap-3 md:px-6">
          <Logo priority className="h-8 w-auto rounded-sm bg-white px-1.5 py-0.5 sm:h-9" />

          <div className="hidden min-w-0 flex-1 md:flex">{searchField}</div>

          <nav className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link
              href="/auth/login"
              className="hidden items-center gap-1.5 rounded px-2 py-1 hover:bg-white/10 lg:flex"
            >
              <User className="h-4 w-4" />
              <span className="leading-tight">
                <span className="block text-[10px] text-white/70">Hello</span>
                <span className="block text-sm font-bold">Account</span>
              </span>
            </Link>
            <Link
              href="/cart"
              className="relative flex items-center gap-1.5 rounded px-2 py-1 hover:bg-white/10"
              aria-label={
                cartReady && totalItems > 0
                  ? `Quote list, ${totalItems} item${totalItems === 1 ? "" : "s"}`
                  : "Quote list"
              }
            >
              <ClipboardList className="h-5 w-5" />
              <span className="hidden leading-tight sm:block">
                <span className="block text-[10px] text-white/70">Your</span>
                <span className="block text-sm font-bold">Quote list</span>
              </span>
              {cartReady && totalItems > 0 && (
                <span className="absolute -right-0.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-[#131921] sm:static sm:ml-0.5">
                  {totalItems}
                </span>
              )}
            </Link>
            <Link
              href="/inquiry"
              className="hidden rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-bold text-[#131921] hover:bg-[var(--accent-hover)] sm:inline-flex"
            >
              Request quote
            </Link>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded hover:bg-white/10 lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label="Menu"
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </nav>
        </div>

        <div className="mx-auto px-3 pb-2 md:hidden">{searchField}</div>
      </header>

      <div className="dept-bar">
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-3 py-1.5 scrollbar-hide md:px-6">
          <Link
            href="/categories"
            className="shrink-0 rounded px-2 py-1 text-xs font-bold text-white hover:bg-white/10"
          >
            All departments
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.slug}`}
              className={cn(
                "shrink-0 whitespace-nowrap rounded px-2 py-1 text-xs text-white/90 hover:bg-white/10 hover:text-white",
                activeCategory === c.slug && "bg-white/15 text-white"
              )}
            >
              {c.name}
            </Link>
          ))}
          <span className="mx-1 hidden h-4 w-px shrink-0 bg-white/20 lg:block" />
          {NAV_LINKS.filter((l) => l.href !== "/products" && l.href !== "/categories").map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hidden shrink-0 rounded px-2 py-1 text-xs text-white/80 hover:bg-white/10 hover:text-white lg:inline"
            >
              {link.label}
            </Link>
          ))}
          <a
            href={COMPANY.phoneHref}
            className="ml-auto hidden shrink-0 text-xs font-semibold text-white hover:underline lg:inline"
          >
            {COMPANY.phone}
          </a>
        </div>
      </div>

      {open && (
        <div className="border-b border-[var(--border)] bg-[var(--surface)] p-3 lg:hidden">
          <div className="flex flex-col">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="rounded-md px-3 py-2.5 text-sm font-medium">
                {link.label}
              </Link>
            ))}
            <Link href="/track-order" className="rounded-md px-3 py-2.5 text-sm font-medium">
              Track quote
            </Link>
            <Link href="/auth/login" className="rounded-md px-3 py-2.5 text-sm font-medium">
              Account
            </Link>
            <Link href="/inquiry" className="rounded-md px-3 py-2.5 text-sm font-bold text-[var(--accent)]">
              Request quote
            </Link>
            <div className="mt-1 flex items-center justify-between px-3 py-2">
              <a href={COMPANY.phoneHref} className="text-sm font-semibold">
                {COMPANY.phone}
              </a>
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Header({ categories = [] }: { categories?: Category[] }) {
  return (
    <Suspense fallback={<div className="h-14 bg-[#131921]" />}>
      <HeaderInner categories={categories} />
    </Suspense>
  );
}
