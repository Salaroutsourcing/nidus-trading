"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { COMPANY } from "@/lib/constants";
import { useCart } from "@/store/cart";

const CUSTOM_VALUE = "__custom__";

export function AddToCartPanel({
  product,
  options = [],
  optionLabel = "Specification",
  initialOption = "",
}: {
  product: {
    id: string;
    name: string;
    slug: string;
    sku: string;
    stock: number;
    image?: string;
  };
  options?: string[];
  optionLabel?: string;
  initialOption?: string;
}) {
  const hasOptions = options.length > 0;
  const matchedInitial = initialOption && options.includes(initialOption)
    ? initialOption
    : "";
  const [selected, setSelected] = useState(
    matchedInitial || (hasOptions ? options[0] : "")
  );
  const [mode, setMode] = useState<"listed" | "custom">(
    initialOption && !matchedInitial && initialOption ? "custom" : "listed"
  );
  const [customSpec, setCustomSpec] = useState(
    initialOption && !matchedInitial ? initialOption : ""
  );
  const [qty, setQty] = useState(1);
  const addItem = useCart((s) => s.addItem);

  const chosenSpec = useMemo(() => {
    if (!hasOptions && !customSpec.trim()) return "";
    if (mode === "custom" || !hasOptions) return customSpec.trim();
    return selected;
  }, [customSpec, hasOptions, mode, selected]);

  const inquiryHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set("product", product.name);
    if (chosenSpec) params.set("spec", chosenSpec);
    return `/inquiry?${params.toString()}`;
  }, [chosenSpec, product.name]);

  function resolveSpecForAction() {
    if (hasOptions && mode === "listed" && selected) return selected;
    if (customSpec.trim()) return customSpec.trim();
    if (hasOptions) return selected;
    return "";
  }

  return (
    <div className="space-y-4 rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
      <div>
        <p className="text-lg font-bold">Pricing on request</p>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Quote-driven supply for B2B and project buyers. Compare options via inquiry —
          no public prices.
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold" htmlFor="pdp-spec">
          {hasOptions ? optionLabel : "Specification"}
        </label>
        {hasOptions ? (
          <select
            id="pdp-spec"
            value={mode === "custom" ? CUSTOM_VALUE : selected}
            onChange={(e) => {
              if (e.target.value === CUSTOM_VALUE) {
                setMode("custom");
                return;
              }
              setMode("listed");
              setSelected(e.target.value);
            }}
            className="h-11 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
          >
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
            <option value={CUSTOM_VALUE}>Other — write your own</option>
          </select>
        ) : null}
        {(mode === "custom" || !hasOptions) && (
          <input
            type="text"
            value={customSpec}
            onChange={(e) => {
              setMode("custom");
              setCustomSpec(e.target.value);
            }}
            placeholder={
              hasOptions
                ? "Type the size / specification you need"
                : "Optional size, model, or specification"
            }
            className="h-11 w-full rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            aria-label="Custom specification"
          />
        )}
        {hasOptions ? (
          <p className="text-[11px] text-[var(--muted)]">
            Pick a listed option, or choose “Other” and type the exact size you need.
          </p>
        ) : (
          <p className="text-[11px] text-[var(--muted)]">
            Add a size or model if it matters for the quotation.
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        <label className="text-sm font-semibold" htmlFor="pdp-qty">
          Qty
        </label>
        <input
          id="pdp-qty"
          type="number"
          min={1}
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
          className="h-11 w-20 rounded-md border border-[var(--border)] bg-[var(--background)] px-3"
        />
        <span className="text-xs text-[var(--muted)]">
          {product.stock > 0 ? "Available — confirm via quote" : "Inquire for availability"}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            const spec = resolveSpecForAction();
            const label = spec ? `${product.name} (${spec})` : product.name;
            addItem(
              {
                productId: spec ? `${product.id}::${spec}` : product.id,
                name: label,
                slug: product.slug,
                sku: product.sku,
                price: 0,
                image: product.image,
                stock: product.stock,
              },
              qty
            );
            toast.success(
              spec
                ? `Added ${qty} × ${product.sku} — ${spec} to quote list`
                : `Added ${qty} × ${product.sku} to quote list`
            );
          }}
        >
          Add to Quote List
        </Button>
        <Button asChild size="lg" variant="secondary" className="w-full">
          <Link href={inquiryHref}>Request Quote</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="w-full">
          <a href={COMPANY.phoneHref}>
            <Phone className="h-4 w-4" />
            Call {COMPANY.phone}
          </a>
        </Button>
      </div>
      <p className="text-[11px] text-[var(--muted)]">
        Need bulk pricing?{" "}
        <Link href="/inquiry" className="font-semibold text-[var(--accent)] hover:underline">
          Send a BOM inquiry
        </Link>
      </p>
    </div>
  );
}
