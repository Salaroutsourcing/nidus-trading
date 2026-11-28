import { buildB2BDescription, type B2BCategory, type B2BProduct } from "../../prisma/catalog-b2b";
import { itemCategory, itemProducts } from "../../prisma/item-list";
import { toolsCategory, toolsProducts } from "../../prisma/tools-list";
import { legacyProductRedirects } from "./legacy-product-redirects";
import { packProductOptions } from "./product-options";

const listedAt = new Date("2026-11-21T00:00:00.000Z");

export type WorkshopCategory = {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  icon: string;
  featured: boolean;
  sortOrder: number;
};

export type WorkshopProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDesc: string;
  sku: string;
  price: number;
  discountPrice: null;
  stock: number;
  images: string;
  specifications: string;
  brand: string;
  tags: string;
  featured: boolean;
  bestSeller: boolean;
  active: boolean;
  mpn: string;
  hsCode?: string;
  countryOfOrigin?: string;
  datasheetUrl: string | null;
  certifications: string;
  warrantyPeriod?: string;
  options?: string[];
  optionLabel?: string;
  legacySlugs?: string[];
  categoryId: string;
  category: WorkshopCategory;
  createdAt: Date;
  updatedAt: Date;
};

function toCategory(source: B2BCategory, id: string): WorkshopCategory {
  return {
    id,
    name: source.name,
    slug: source.slug,
    description: source.description,
    image: source.image,
    icon: source.icon,
    featured: source.featured,
    sortOrder: source.sortOrder,
  };
}

export function workshopCategory(): WorkshopCategory {
  return toCategory(toolsCategory, "cat-workshop-hand-tools");
}

export function itemListCategory(): WorkshopCategory {
  return toCategory(itemCategory, "cat-fasteners-fittings-components");
}

export function listedCategories(): WorkshopCategory[] {
  return [workshopCategory(), itemListCategory()];
}

export function withListedCategories<T extends { slug: string }>(stored: T[]) {
  const slugs = new Set(stored.map((item) => item.slug));
  return [...stored, ...listedCategories().filter((item) => !slugs.has(item.slug))];
}

function toProducts(source: B2BProduct[], category: WorkshopCategory, idPrefix: string): WorkshopProduct[] {
  return source.map((product) => {
    const baseSpecs = Object.fromEntries(
      product.specs.map((spec) => [spec.name, spec.value])
    );
    return {
      id: `${idPrefix}-${product.sku}`,
      name: product.title,
      slug: product.slug,
      description: buildB2BDescription(product),
      shortDesc: product.shortDesc,
      sku: product.sku,
      price: 1,
      discountPrice: null,
      stock: product.stock,
      images: JSON.stringify(product.images?.length ? product.images : [product.image]),
      specifications: JSON.stringify(
        packProductOptions(baseSpecs, product.options, product.optionLabel)
      ),
      brand: product.brand,
      tags: JSON.stringify(product.tags),
      featured: false,
      bestSeller: false,
      active: true,
      mpn: product.mpn,
      hsCode: product.hsCode,
      countryOfOrigin: product.countryOfOrigin,
      datasheetUrl: product.datasheetUrl ?? null,
      certifications: "[]",
      warrantyPeriod: product.warrantyPeriod,
      options: product.options ?? [],
      optionLabel: product.optionLabel ?? "Specification",
      legacySlugs: product.legacySlugs ?? [],
      categoryId: category.id,
      category,
      createdAt: listedAt,
      updatedAt: listedAt,
    };
  });
}

export function workshopProducts(): WorkshopProduct[] {
  return [
    ...toProducts(toolsProducts, workshopCategory(), "tool"),
    ...toProducts(itemProducts, itemListCategory(), "item"),
  ];
}

export function findWorkshopProduct(idOrSlug: string) {
  return (
    workshopProducts().find(
      (product) =>
        product.id === idOrSlug ||
        product.slug === idOrSlug ||
        product.sku === idOrSlug ||
        product.legacySlugs?.includes(idOrSlug)
    ) ?? null
  );
}

/** Map old per-size product slugs to the consolidated listing. */
export function findLegacyWorkshopRedirect(slug: string): {
  slug: string;
  option?: string;
} | null {
  return legacyProductRedirects[slug] ?? null;
}

/** Tools that are not already stored under the same SKU. */
export function workshopProductsMissingFrom(skus: Iterable<string>) {
  const have = new Set(skus);
  return workshopProducts().filter((product) => !have.has(product.sku));
}

/**
 * Merge DB products with the file-based workshop / item catalog.
 * Hides old per-size duplicate rows and prefers consolidated listings that
 * expose selectable specification options.
 */
export function mergeListedProducts<T extends { sku: string; slug: string }>(
  dbProducts: T[]
): Array<T | WorkshopProduct> {
  const legacySlugs = new Set(Object.keys(legacyProductRedirects));
  const kept = dbProducts.filter((product) => !legacySlugs.has(product.slug));
  const bySku = new Map<string, T | WorkshopProduct>(
    kept.map((product) => [product.sku, product])
  );

  for (const product of workshopProducts()) {
    const existing = bySku.get(product.sku);
    if (!existing || (product.options?.length ?? 0) > 0) {
      bySku.set(product.sku, product);
    }
  }

  return [...bySku.values()];
}
