"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { BuyBox, ProductGallery } from "@/components/product-buy";
import { ReviewsView } from "@/components/product-reviews";
import { Stars } from "@/components/stars";
import { Heading, PillLink } from "@/components/ui";
import type { ProductReviews } from "@/lib/caelinex/reviews";
import type { Finish, Product } from "@/lib/commerce/types";

/** Product structured data for search results, priced in the shop's own currency. */
function productJsonLd(
  p: Product,
  rating?: { average: number; count: number },
) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const abs = (src: string) => (src.startsWith("http") ? src : `${site}${src}`);
  const { amount, currency } = priceFor(p.prices, "INR");
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.summary,
    image: p.images.map((i) => abs(i.src)),
    brand: { "@type": "Brand", name: "Guvira" },
    offers: {
      "@type": "Offer",
      priceCurrency: currency,
      price: amount,
      url: `${site}/products/${p.slug}`,
    },
    ...(rating && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: rating.average,
        reviewCount: rating.count,
      },
    }),
  }).replace(/</g, "\\u003c");
}

interface ProductClientProps {
  product: Product;
  category: Awaited<ReturnType<typeof import("@/lib/commerce").getCategory>>;
  related: Awaited<ReturnType<typeof import("@/lib/commerce").relatedProducts>>;
  sizeGuide: { enabled: boolean; text?: string };
  reviews: ProductReviews | null;
  script: string;
  caps: string;
}

export function ProductClient({
  product,
  category,
  related,
  sizeGuide,
  reviews,
  script,
  caps,
}: ProductClientProps) {
  const [selectedFinish, _setSelectedFinish] = useState<Finish | undefined>(
    product.finishes?.[0],
  );

  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: structured data for search engines, built from our own catalog
        dangerouslySetInnerHTML={{
          __html: productJsonLd(product, reviews?.summary),
        }}
      />
      <div className="wrap">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          {category && (
            <>
              <Link href={`/shop/${category.slug}`}>{category.name}</Link>
              <span aria-hidden="true">/</span>
            </>
          )}
          <span aria-current="page">{product.name}</span>
        </nav>
        <section className="pdp" aria-labelledby="p-h">
          <ProductGallery product={product} selectedFinish={selectedFinish} />
          <div className="buy">
            <Heading as="h1" id="p-h" script={script} caps={caps} />
            {reviews && (
              <a className="pdp-rating" href="#reviews-h">
                <Stars value={reviews.summary.average} />
                <span>
                  {reviews.summary.average.toFixed(1)} · {reviews.summary.count}{" "}
                  {reviews.summary.count === 1 ? "review" : "reviews"}
                </span>
              </a>
            )}
            {product.summary && <p className="lead">{product.summary}</p>}
            <BuyBox product={product} />
            <div className="acc">
              {product.description && (
                <details open>
                  <summary>
                    Description
                    <Icon name="plus" />
                  </summary>
                  <p>{product.description}</p>
                </details>
              )}
              {sizeGuide.enabled && sizeGuide.text && (
                <details id="size-guide">
                  <summary>
                    Size guide
                    <Icon name="plus" />
                  </summary>
                  <p>{sizeGuide.text}</p>
                </details>
              )}
              {product.details.length > 0 && (
                <details>
                  <summary>
                    Details
                    <Icon name="plus" />
                  </summary>
                  <ul>
                    {product.details.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </details>
              )}
              <details>
                <summary>
                  Shipping and returns
                  <Icon name="plus" />
                </summary>
                <p>
                  We dispatch every order within 24 hours. Delivery then takes
                  the standard time for your address, shown at checkout.
                </p>
                <p>
                  We do not accept returns at the moment. A damaged or wrong
                  piece is replaced, so film the unboxing as proof.{" "}
                  <Link href="/help/shipping">Read the full policy</Link>
                </p>
              </details>
            </div>
          </div>
        </section>
      </div>

      <ReviewsView data={reviews} />

      <section className="sec panel-wrap" aria-labelledby="pair-h">
        <div className="panel">
          <div className="sec-head">
            <Heading
              script="pairs"
              caps="Well with"
              className="on-dark"
              id="pair-h"
            />
            <PillLink href="/shop">View all</PillLink>
          </div>
          <div className="grid4">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                sizes="(max-width: 860px) 50vw, 25vw"
              />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

import { ProductCard } from "@/components/product-card";
import { priceFor } from "@/lib/commerce/price";
