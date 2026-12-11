import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Crumb = { label: string; href?: string };

type AdminPageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  crumbs?: Crumb[];
  className?: string;
};

/** Consistent admin page chrome: optional crumbs, title, subtitle, primary actions. */
export function AdminPageHeader({
  title,
  description,
  actions,
  crumbs,
  className,
}: AdminPageHeaderProps) {
  return (
    <header
      className={cn(
        "admin-page-header flex flex-wrap items-end justify-between gap-3",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {crumbs && crumbs.length > 0 ? (
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1 text-[11px] text-[var(--muted)]"
          >
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              return (
                <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1">
                  {index > 0 ? <span aria-hidden="true">/</span> : null}
                  {crumb.href && !last ? (
                    <Link
                      href={crumb.href}
                      className="font-medium text-[var(--muted)] transition hover:text-[var(--accent)]"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={last ? "font-semibold text-[var(--foreground)]" : undefined}>
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>
        ) : null}
        <h1 className="display-font text-xl font-semibold leading-tight tracking-tight sm:text-2xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}
