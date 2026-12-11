import Link from "next/link";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma, resolvePrisma } from "@/lib/prisma";
import { formatPKR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

async function quoteSnapshot() {
  try {
    const openQuotes = await prisma.quotation.count({
      where: { status: { in: ["DRAFT", "SENT"] } },
    });
    return { openQuotes };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return { openQuotes: 0 };
    }
    throw error;
  }
}

async function ledgerSnapshot() {
  try {
    const [issuedInvoices, salesTaxAgg, furtherTaxAgg] = await Promise.all([
      prisma.salesInvoice.count({ where: { status: "ISSUED" } }),
      prisma.salesInvoice.aggregate({
        _sum: { salesTax: true },
        where: { status: "ISSUED", kind: "SALES_TAX" },
      }),
      prisma.salesInvoice.aggregate({
        _sum: { furtherTax: true },
        where: { status: "ISSUED", kind: "SALES_TAX" },
      }),
    ]);
    return {
      issuedInvoices,
      salesTaxCollected:
        Number(salesTaxAgg._sum.salesTax ?? 0) + Number(furtherTaxAgg._sum.furtherTax ?? 0),
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return { issuedInvoices: 0, salesTaxCollected: 0 };
    }
    throw error;
  }
}

export default async function AdminDashboard() {
  await resolvePrisma();
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") redirect("/admin/login");

  const [
    orders,
    pendingQuotes,
    inquiries,
    products,
    invoicedAgg,
    recentOrders,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { total: 0, status: { not: "CANCELLED" } } }),
    prisma.inquiry.count({ where: { status: "NEW" } }),
    prisma.product.count({ where: { active: true } }),
    prisma.order.aggregate({
      _sum: { total: true },
      where: { status: { not: "CANCELLED" }, total: { gt: 0 } },
    }),
    prisma.order.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const ledger = await ledgerSnapshot();
  const quotes = await quoteSnapshot();
  const issuedInvoices = ledger.issuedInvoices;
  const salesTaxCollected = ledger.salesTaxCollected;

  const stats = [
    { label: "Orders / Quotes", value: String(orders), href: "/admin/orders" },
    { label: "Pending pricing", value: String(pendingQuotes), href: "/admin/invoices/orders" },
    { label: "Open quotations", value: String(quotes.openQuotes), href: "/admin/quotations" },
    { label: "Issued invoices", value: String(issuedInvoices), href: "/admin/invoices" },
    { label: "Sales tax collected", value: formatPKR(salesTaxCollected), href: "/admin/invoices" },
    { label: "New Inquiries", value: String(inquiries), href: "/admin/inquiries" },
    { label: "Active Products", value: String(products), href: "/admin/products" },
    {
      label: "Quoted order value",
      value: formatPKR(invoicedAgg._sum.total || 0),
      href: "/admin/orders",
    },
  ];

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Dashboard"
        description={`Welcome back, ${session.user.name || "Admin"}. Ops snapshot for Nidus Trading.`}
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
