"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminFetch } from "@/lib/admin-fetch";
import type { InvoiceSettingsDTO } from "@/lib/invoices/types";

type InvoiceSettingsFormProps = {
  compact?: boolean;
};

/** Seller tax identity + default terms used by the invoice ledger. */
export function InvoiceSettingsForm({ compact = false }: InvoiceSettingsFormProps) {
  const [settings, setSettings] = useState<InvoiceSettingsDTO | null>(null);
  const [salesTaxRate, setSalesTaxRate] = useState("18");
  const [furtherTaxRate, setFurtherTaxRate] = useState("4");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void adminFetch<InvoiceSettingsDTO>("/api/invoices/ledger/settings")
      .then((data) => {
        if (cancelled) return;
        setSettings(data);
        setSalesTaxRate(String(data.salesTaxRate));
        setFurtherTaxRate(String(data.furtherTaxRate));
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : "Could not load settings");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    if (!settings) return;
    setBusy(true);
    try {
      const saved = await adminFetch<InvoiceSettingsDTO>("/api/invoices/ledger/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          salesTaxRate: Number(salesTaxRate),
          furtherTaxRate: Number(furtherTaxRate),
        }),
      });
      setSettings(saved);
      setSalesTaxRate(String(saved.salesTaxRate));
      setFurtherTaxRate(String(saved.furtherTaxRate));
      toast.success("Invoice settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings");
    } finally {
      setBusy(false);
    }
  }

  if (loading || !settings) {
    return <p className="text-sm text-[var(--muted)]">Loading settings…</p>;
  }

  return (
    <section className={`admin-glass ${compact ? "p-2.5" : "p-4"} max-w-2xl`}>
      <h2 className="font-semibold">Nidus Trading tax identity</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        These details print on every sales tax invoice and are frozen on the document when you
        issue it. Confirm the rates against your current registration before issuing.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Seller NTN</span>
          <Input
            value={settings.sellerNtn}
            onChange={(event) => setSettings({ ...settings, sellerNtn: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Seller STRN</span>
          <Input
            value={settings.sellerStrn}
            onChange={(event) => setSettings({ ...settings, sellerStrn: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Sales tax rate %</span>
          <Input
            inputMode="decimal"
            value={salesTaxRate}
            onChange={(event) => setSalesTaxRate(event.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Further tax rate %</span>
          <Input
            inputMode="decimal"
            value={furtherTaxRate}
            onChange={(event) => setFurtherTaxRate(event.target.value)}
          />
        </label>
      </div>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-[var(--muted)]">Payment details</span>
        <Textarea
          value={settings.paymentDetails}
          onChange={(event) => setSettings({ ...settings, paymentDetails: event.target.value })}
        />
      </label>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-[var(--muted)]">Default terms</span>
        <Textarea
          value={settings.defaultTerms}
          onChange={(event) => setSettings({ ...settings, defaultTerms: event.target.value })}
        />
      </label>
      <Button className="mt-3" disabled={busy} onClick={() => void save()}>
        {busy ? "Saving…" : "Save settings"}
      </Button>
    </section>
  );
}
