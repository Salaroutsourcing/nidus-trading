import Link from "next/link";
import { Hero } from "@/components/home/hero";
import { HowWeHelp } from "@/components/home/how-we-help";
import { TrustBar } from "@/components/home/trust-bar";
import { CategoryGrid } from "@/components/home/category-grid";
import { ProductRow } from "@/components/home/product-row";
import { FaqSection } from "@/components/home/faq-section";
import { Testimonials } from "@/components/home/testimonials";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { withListedCategories } from "@/lib/workshop-tools";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Industrial & IT hardware for tenders and projects",
  description:
    "Nidus Trading, in Rawalpindi, supplies genuine industrial and IT hardware for government tenders and enterprise projects across Pakistan. Request a quotation with datasheets, HS codes, and origin documents.",
  alternates: { canonical: "/" },
};

function mapProduct(
  product: {
    id: string;
    name: string;
    slug: string;
    sku: string;
    stock: number;
    images: string;
    brand: string | null;
    bestSeller: boolean;
    shortDesc: string | null;
    category: { name: string };
  }
) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    stock: product.stock,
    images: product.images,
    brand: product.brand,
    bestSeller: product.bestSeller,
    shortDesc: product.shortDesc,
    category: product.category,
  };
}

export default async function HomePage() {
  let categories: Awaited<ReturnType<typeof prisma.category.findMany>> = [];
  let bestSellers: Awaited<ReturnType<typeof prisma.product.findMany>> = [];
  let featured: Awaited<ReturnType<typeof prisma.product.findMany>> = [];
  let posts: Awaited<ReturnType<typeof prisma.blogPost.findMany>> = [];
  try {
    [categories, bestSellers, featured, posts] = await Promise.all([
      prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.product.findMany({
        where: { active: true, bestSeller: true },
        include: { category: true },
        take: 10,
        orderBy: { updatedAt: "desc" },
      }),
      prisma.product.findMany({
        where: { active: true, featured: true },
        include: { category: true },
        take: 10,
        orderBy: { updatedAt: "desc" },
      }),
      prisma.blogPost.findMany({
        where: { published: true },
        orderBy: { publishedAt: "desc" },
        take: 3,
      }),
    ]);
  } catch {
    // Still render marketing home when D1 is cold / unavailable.
  }

  const categoryList = withListedCategories(categories);

  return (
    <>
      <Hero />
      <CategoryGrid
        id="what-we-supply"
        categories={categoryList}
        title="Shop by department"
        subtitle="Open a line, add the parts to your quote list, and we price the quantity."
      />

      <ProductRow
        title="Parts clients ask for most"
        subtitle="Add them to a quote list and we price the quantity you actually need."
        href="/products?sort=featured"
        products={bestSellers.map(mapProduct)}
      />

      <ProductRow
        title="Often used on tenders and projects"
        subtitle="Networking, data-center, automation, and backup-power items buyers put on a bill of quantities."
        href="/products?sort=featured"
        products={featured.map(mapProduct)}
      />

      <HowWeHelp />
      <TrustBar />

      <section className="mx-auto max-w-7xl px-4 py-6 md:px-6">
        <div className="relative overflow-hidden rounded-md bg-[#232f3e] px-5 py-6 text-white md:px-8">
          <div className="relative max-w-2xl">
            <h2 className="display-font text-3xl font-bold">Have a list, not a single part?</h2>
            <p className="mt-3 text-white/80">
              Send a bill of materials or several part numbers together. We reply
              with what is available and the commercial terms for the whole
              requirement. There is no checkout payment — the quotation comes from our team.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/inquiry">Request a Quote</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20"
              >
                <Link href="/track-order">Track Quote / Order</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <FaqSection />
      <Testimonials />

      <section className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="display-font text-2xl font-bold md:text-3xl">
              Buying guides
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Spec tips for networking, storage, test instruments, and backup power.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/blog">All insights</Link>
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {posts.map((post) => (
            <Link
              key={post.id}
              href={`/blog/${post.slug}`}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-5 transition hover:border-[var(--accent)] hover:shadow-sm"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                Guide
              </p>
              <h3 className="mt-2 text-base font-bold">{post.title}</h3>
              <p className="mt-2 line-clamp-3 text-sm text-[var(--muted)]">
                {post.excerpt}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
