import { Prisma } from "@prisma/client";
import { prisma, usesSqliteBackend } from "@/lib/prisma";
import { listQuotations } from "@/lib/quotations/service";

export type DashboardMetrics = {
  counts: {
    orders: number;
    pendingPricing: number;
    openQuotes: number;
    issuedInvoices: number;
    newInquiries: number;
    activeProducts: number;
    quotedOrderValue: number;
    salesTaxCollected: number;
  };
  conversion: {
    inquiries: number;
    withQuote: number;
    withInvoice: number;
    convertedStatus: number;
    inquiryToQuoteRate: number;
    inquiryToInvoiceRate: number;
    quotesSent: number;
    quotesInvoiced: number;
    quoteToInvoiceRate: number;
    ordersPriced: number;
    ordersWithInvoice: number;
    orderToInvoiceRate: number;
  };
  taxByMonth: Array<{
    month: string;
    salesTax: number;
    furtherTax: number;
    total: number;
    invoiceCount: number;
  }>;
  margin: {
    quoteCount: number;
    sellTotal: number;
    marginTotal: number;
    marginPercent: number;
  };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    total: number;
    status: string;
  }>;
};

function rate(part: number, whole: number) {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

function money(value: number) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

async function safeQuoteOpenCount() {
  try {
    return await prisma.quotation.count({ where: { status: { in: ["DRAFT", "SENT"] } } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return 0;
    }
    throw error;
  }
}

async function taxByMonth(): Promise<DashboardMetrics["taxByMonth"]> {
  try {
    const rows = usesSqliteBackend()
      ? await prisma.$queryRaw<
          Array<{ month: string; salesTax: number | null; furtherTax: number | null; invoiceCount: number | bigint }>
        >`
          SELECT
            strftime('%Y-%m', datetime(COALESCE("issuedAt", "createdAt"), '+5 hours')) AS month,
            SUM("salesTax") AS salesTax,
            SUM("furtherTax") AS furtherTax,
            COUNT(*) AS invoiceCount
          FROM "SalesInvoice"
          WHERE status = 'ISSUED' AND kind = 'SALES_TAX'
          GROUP BY month
          ORDER BY month DESC
          LIMIT 12
        `
      : await prisma.$queryRaw<
          Array<{ month: string; salesTax: number | null; furtherTax: number | null; invoiceCount: number | bigint }>
        >`
          SELECT
            to_char(COALESCE("issuedAt", "createdAt") + interval '5 hours', 'YYYY-MM') AS month,
            SUM("salesTax") AS "salesTax",
            SUM("furtherTax") AS "furtherTax",
            COUNT(*)::int AS "invoiceCount"
          FROM "SalesInvoice"
          WHERE status = 'ISSUED' AND kind = 'SALES_TAX'
          GROUP BY 1
          ORDER BY 1 DESC
          LIMIT 12
        `;

    return rows
      .filter((row) => row.month)
      .map((row) => {
        const salesTax = money(Number(row.salesTax ?? 0));
        const furtherTax = money(Number(row.furtherTax ?? 0));
        return {
          month: String(row.month),
          salesTax,
          furtherTax,
          total: money(salesTax + furtherTax),
          invoiceCount: Number(row.invoiceCount || 0),
        };
      })
      .reverse();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return [];
    }
    // Bad SQL dialect or empty table — keep dashboard up.
    console.error("[dashboard.taxByMonth]", error);
    return [];
  }
}

async function conversionSnapshot(): Promise<DashboardMetrics["conversion"]> {
  const [
    inquiries,
    withQuote,
    withInvoice,
    convertedStatus,
    quotesSent,
    quotesInvoiced,
    ordersPriced,
    ordersWithInvoice,
  ] = await Promise.all([
    prisma.inquiry.count(),
    prisma.inquiry.count({ where: { quotations: { some: {} } } }),
    prisma.inquiry.count({ where: { salesInvoices: { some: { status: "ISSUED" } } } }),
    prisma.inquiry.count({ where: { status: "CONVERTED" } }),
    prisma.quotation.count({ where: { status: { in: ["SENT", "ACCEPTED", "INVOICED", "DECLINED", "EXPIRED"] } } }),
    prisma.quotation.count({ where: { status: "INVOICED" } }),
    prisma.order.count({ where: { status: { not: "CANCELLED" }, total: { gt: 0 } } }),
    prisma.order.count({ where: { salesInvoices: { some: {} } } }),
  ]);

  return {
    inquiries,
    withQuote,
    withInvoice,
    convertedStatus,
    inquiryToQuoteRate: rate(withQuote, inquiries),
    inquiryToInvoiceRate: rate(withInvoice, inquiries),
    quotesSent,
    quotesInvoiced,
    quoteToInvoiceRate: rate(quotesInvoiced, quotesSent),
    ordersPriced,
    ordersWithInvoice,
    orderToInvoiceRate: rate(ordersWithInvoice, ordersPriced),
  };
}

async function marginSnapshot(): Promise<DashboardMetrics["margin"]> {
  try {
    const quotes = await listQuotations();
    const scored = quotes.filter((quote) =>
      ["SENT", "ACCEPTED", "INVOICED"].includes(quote.status),
    );
    const sellTotal = money(scored.reduce((sum, quote) => sum + (quote.sellTotal || 0), 0));
    const marginTotal = money(scored.reduce((sum, quote) => sum + (quote.margin || 0), 0));
    const marginPercent = sellTotal > 0 ? money((marginTotal / sellTotal) * 100) : 0;
    return {
      quoteCount: scored.length,
      sellTotal,
      marginTotal,
      marginPercent,
    };
  } catch (error) {
    console.error("[dashboard.margin]", error);
    return { quoteCount: 0, sellTotal: 0, marginTotal: 0, marginPercent: 0 };
  }
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const [
    orders,
    pendingPricing,
    newInquiries,
    activeProducts,
    quotedAgg,
    recentOrders,
    issuedInvoices,
    salesTaxAgg,
    furtherTaxAgg,
    openQuotes,
    conversion,
    taxMonths,
    margin,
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
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        total: true,
        status: true,
      },
    }),
    prisma.salesInvoice.count({ where: { status: "ISSUED" } }).catch((error) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") return 0;
      throw error;
    }),
    prisma.salesInvoice
      .aggregate({
        _sum: { salesTax: true },
        where: { status: "ISSUED", kind: "SALES_TAX" },
      })
      .catch((error) => {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
          return { _sum: { salesTax: 0 } };
        }
        throw error;
      }),
    prisma.salesInvoice
      .aggregate({
        _sum: { furtherTax: true },
        where: { status: "ISSUED", kind: "SALES_TAX" },
      })
      .catch((error) => {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
          return { _sum: { furtherTax: 0 } };
        }
        throw error;
      }),
    safeQuoteOpenCount(),
    conversionSnapshot().catch((error) => {
      console.error("[dashboard.conversion]", error);
      return {
        inquiries: 0,
        withQuote: 0,
        withInvoice: 0,
        convertedStatus: 0,
        inquiryToQuoteRate: 0,
        inquiryToInvoiceRate: 0,
        quotesSent: 0,
        quotesInvoiced: 0,
        quoteToInvoiceRate: 0,
        ordersPriced: 0,
        ordersWithInvoice: 0,
        orderToInvoiceRate: 0,
      } satisfies DashboardMetrics["conversion"];
    }),
    taxByMonth(),
    marginSnapshot(),
  ]);

  return {
    counts: {
      orders,
      pendingPricing,
      openQuotes,
      issuedInvoices: Number(issuedInvoices) || 0,
      newInquiries,
      activeProducts,
      quotedOrderValue: money(Number(quotedAgg._sum.total || 0)),
      salesTaxCollected: money(
        Number(salesTaxAgg._sum.salesTax ?? 0) + Number(furtherTaxAgg._sum.furtherTax ?? 0),
      ),
    },
    conversion,
    taxByMonth: taxMonths,
    margin,
    recentOrders,
  };
}
