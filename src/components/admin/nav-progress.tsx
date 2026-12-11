"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** Thin accent bar while admin soft-navigations resolve. */
export function AdminNavProgress() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) {
        return;
      }
      const target = (event.target as HTMLElement | null)?.closest("a[href]");
      if (!(target instanceof HTMLAnchorElement)) return;
      const href = target.getAttribute("href");
      if (!href || !href.startsWith("/admin") || href.startsWith("/admin/login")) return;
      if (href.split("?")[0] === pathname) return;
      setActive(true);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [pathname]);

  useEffect(() => {
    setActive(false);
  }, [pathname]);

  if (!active) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[90] h-0.5 overflow-hidden bg-transparent"
      aria-hidden
    >
      <div className="admin-nav-progress h-full w-1/3 bg-[var(--accent)]" />
    </div>
  );
}
