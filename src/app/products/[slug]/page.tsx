import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductClient } from "@/components/product-client";
import { getProductReviews } from "@/lib/caelinex/reviews";
import { getShopSettings } from "@/lib/caelinex/settings";
import { getCategory, getProduct, relatedProducts } from "@/lib/commerce";
import { splitName } from "@/lib/commerce/utils";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.summary,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { images: [p.images[0].src] },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const [category, related] = await Promise.all([
    getCategory(product.category),
    relatedProducts(product),
  ]);
  const { productPage } = await getShopSettings();
  const sizeGuide = productPage.sizeGuide;
  const { script, caps } = splitName(product.name);
  const rr = await getProductReviews(product.slug);
  // $FlowFixMe[incompatible-type] - StorefrontResult is a union; we narrow via rr.ok
  const reviews =
    rr.ok && rr.value.enabled && rr.value.total > 0 ? rr.value : null;

  return (
    <ProductClient
      product={product}
      category={category}
      related={related}
      sizeGuide={sizeGuide}
      reviews={reviews}
      script={script}
      caps={caps}
    />
  );
}
