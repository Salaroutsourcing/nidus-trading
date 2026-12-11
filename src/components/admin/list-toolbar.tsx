"use client";

import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ChipOption = { value: string; label: string };

type AdminListToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  chips?: ChipOption[];
  chipValue?: string;
  onChipChange?: (value: string) => void;
  resultLabel?: string;
  trailing?: ReactNode;
};

export function AdminListToolbar({
  search,
  onSearchChange,
  searchPlaceholder = "Search…",
  chips,
  chipValue,
  onChipChange,
  resultLabel,
  trailing,
}: AdminListToolbarProps) {
  return (
    <div className="admin-list-toolbar space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="min-w-[12rem] flex-1 sm:max-w-sm"
          aria-label={searchPlaceholder}
        />
        {trailing}
        {resultLabel ? (
          <p className="ml-auto text-xs font-medium text-[var(--muted)]">{resultLabel}</p>
        ) : null}
      </div>
      {chips && chips.length > 0 && onChipChange ? (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filters">
          {chips.map((chip) => (
            <button
              key={chip.value}
              type="button"
              aria-pressed={chipValue === chip.value}
              onClick={() => onChipChange(chip.value)}
              className={cn("admin-chip", chipValue === chip.value && "admin-chip-dark")}
            >
              {chip.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type AdminPaginationProps = {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  total: number;
  pageSize: number;
};

export function AdminPagination({
  page,
  pageCount,
  onPageChange,
  total,
  pageSize,
}: AdminPaginationProps) {
  if (total <= pageSize) return null;
  const from = page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <p className="text-xs text-[var(--muted)]">
        Showing {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <span className="px-2 text-xs font-medium text-[var(--muted)]">
          {page + 1} / {pageCount}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page >= pageCount - 1}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

/** Slice a filtered list for client-side pagination. */
export function paginate<T>(items: T[], page: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(0, page), pageCount - 1);
  const slice = items.slice(safePage * pageSize, safePage * pageSize + pageSize);
  return { slice, pageCount, page: safePage };
}
