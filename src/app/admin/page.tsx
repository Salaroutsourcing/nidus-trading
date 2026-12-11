import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolvePrisma } from "@/lib/prisma";
import { getDashboardMetrics } from "@/lib/admin/dashboard-metrics";
import { formatPKR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

function pct(value: number) {
  return `${value.toFixed(value % 1 === 0 ? 0 : 1)}%`;
}

export default async function AdminDashboard() {
  await resolvePrisma();
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") redirect("/admin/login");

  const metrics = await getDashboardMetrics();
  const { counts, conversion, taxByMonth, margin, recentOrders } = metrics;
  const maxTax = Math.max(...taxByMonth.map((row) => row.total), 1);

  const stats = [
    { label: "Orders / Quotes", value: String(counts.orders), href: "/admin/orders" },
    { label: "Pending pricing", value: String(counts.pendingPricing), href: "/admin/invoices/orders" },
    { label: "Open quotations", value: String(counts.openQuotes), href: "/admin/quotations" },
    { label: "Issued invoices", value: String(counts.issuedInvoices), href: "/admin/invoices" },
    { label: "Sales tax collected", value: formatPKR(counts.salesTaxCollected), href: "/admin/invoices" },
    { label: "New Inquiries", value: String(counts.newInquiries), href: "/admin/inquiries" },
    { label: "Active Products", value: String(counts.activeProducts), href: "/admin/products" },
    {
      label: "Quoted order value",
      value: formatPKR(counts.quotedOrderValue),
      href: "/admin/orders",
    },
  ];

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Dashboard"
        description={`Welcome back, ${session.user.name || "Admin"}. Conversion, tax, and margin for the trading desk. Press ⌘K / Ctrl+K to jump.`}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/inquiries">Review inquiries</Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="admin-glass px-3.5 py-3 transition hover:border-[var(--accent)]"
          >
            <p className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
              {stat.label}
            </p>
            <p className="mt-2 text-lg font-bold leading-none">{stat.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <section className="admin-glass space-y-3 p-3.5 lg:col-span-1">
          <h2 className="text-sm font-semibold">Conversion</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[var(--muted)]">Inquiry → quote</dt>
              <dd className="font-semibold">
                {pct(conversion.inquiryToQuoteRate)}
                <span className="ml-1 text-xs font-normal text-[var(--muted)]">
                  {conversion.withQuote}/{conversion.inquiries}
                </span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[var(--muted)]">Inquiry → invoice</dt>
              <dd className="font-semibold">
                {pct(conversion.inquiryToInvoiceRate)}
                <span className="ml-1 text-xs font-normal text-[var(--muted)]">
                  {conversion.withInvoice}/{conversion.inquiries}
                </span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[var(--muted)]">Quote → invoiced</dt>
              <dd className="font-semibold">
                {pct(conversion.quoteToInvoiceRate)}
                <span className="ml-1 text-xs font-normal text-[var(--muted)]">
                  {conversion.quotesInvoiced}/{conversion.quotesSent}
                </span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[var(--muted)]">Order → invoice</dt>
              <dd className="font-semibold">
                {pct(conversion.orderToInvoiceRate)}
                <span className="ml-1 text-xs font-normal text-[var(--muted)]">
                  {conversion.ordersWithInvoice}/{conversion.ordersPriced}
                </span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-[var(--border)] pt-2">
              <dt className="text-[var(--muted)]">Marked converted</dt>
              <dd className="font-semibold">{conversion.convertedStatus}</dd>
            </div>
          </dl>
        </section>

        <section className="admin-glass space-y-3 p-3.5 lg:col-span-1">
          <h2 className="text-sm font-semibold">Quotation margin</h2>
          <p className="text-xs text-[var(--muted)]">
            Sent, accepted, and invoiced quotes — sell vs buy/expense costs.
          </p>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Quotes scored</dt>
              <dd className="font-semibold">{margin.quoteCount}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Sell total</dt>
              <dd className="font-semibold">{formatPKR(margin.sellTotal)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Gross margin</dt>
              <dd className="font-semibold">{formatPKR(margin.marginTotal)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Margin %</dt>
              <dd className="font-semibold text-[var(--accent)]">{pct(margin.marginPercent)}</dd>
            </div>
          </dl>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/quotations">Open quotations</Link>
          </Button>
        </section>

        <section className="admin-glass space-y-3 p-3.5 lg:col-span-1">
          <h2 className="text-sm font-semibold">Sales tax by month</h2>
          {taxByMonth.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No issued sales-tax invoices yet.</p>
          ) : (
            <ul className="space-y-2">
              {taxByMonth.map((row) => (
                <li key={row.month}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{row.month}</span>
                    <span className="text-[var(--muted)]">
                      {row.invoiceCount} inv · {formatPKR(row.total)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-black/5">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(6, (row.total / maxTax) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent orders</h2>
          <Link href="/admin/orders" className="text-sm font-semibold text-[var(--accent)]">
            View all
          </Link>
        </div>
        <div className="admin-glass overflow-hidden">
          {recentOrders.length === 0 ? (
            <p className="p-6 text-center text-sm text-[var(--muted)]">
              No orders yet. Quote submissions will appear here.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-[var(--border)] last:border-0"
                  >
                    <td className="font-medium">{order.orderNumber}</td>
                    <td>{order.customerName}</td>
                    <td>
                      {order.total === 0 ? (
                        <span className="text-[var(--muted)]">RFQ</span>
                      ) : (
                        formatPKR(order.total)
                      )}
                    </td>
                    <td>
                      <Badge>{order.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
