"use client";

import clsx from "clsx";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { checkDelivery, type DeliveryCheck } from "@/app/delivery/actions";
import { submitEnquiry } from "@/app/enquiries/actions";
import { COUNTRIES } from "@/lib/checkout/countries";
import type { Finish, Product } from "@/lib/commerce/types";
import { promiseIcon } from "@/lib/promise-icons";
import { useShop } from "@/lib/store/shop";
import { Icon } from "./icons";
import { Price } from "./price";
import { useShopConfig } from "./shop-config";
import { PillButton } from "./ui";

const FINISH_LABELS: Record<Finish, string> = {
  gold: "Gold",
  "rose-gold": "Rose Gold",
  rhodium: "Rhodium",
};

// Finish swatch colors derived from the brand gold tone, kept quiet so the
// product images and selections carry the visual weight.
const FINISH_SWATCHES: Record<Finish, string> = {
  gold: "rgb(var(--gold-rgb) / 0.15)",
  "rose-gold": "rgb(var(--gold-rgb) / 0.12)",
  rhodium: "rgb(var(--ink-rgb) / 0.15)",
};

/**
 * Thumbnails down the left, the chosen photo on the right. The photo zooms
 * where the pointer is on a mouse; on touch it swipes to the next photo.
 * When a finish is selected, shows finish-specific images if available.
 */
export function ProductGallery({
  product,
  selectedFinish,
}: {
  product: Product;
  selectedFinish?: Finish;
}) {
  const [active, setActive] = useState(0);
  const images = useMemo(() => {
    if (selectedFinish && product.variants) {
      const variant = product.variants.find((v) => v.finish === selectedFinish);
      if (variant?.images?.length) return variant.images;
    }
    return product.images;
  }, [product, selectedFinish]);
  const count = images.length;
  const thumbs = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const show = (i: number) => {
    const next = (i + count) % count;
    setActive(next);
    thumbs.current?.children[next]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "smooth",
    });
  };

  return (
    <div className="gallery">
      <div className="thumbs" ref={thumbs}>
        {images.map((im, i) => (
          <button
            key={im.src}
            type="button"
            className={clsx("thumb", i === active && "on")}
            aria-label={`Show photo ${i + 1} of ${count}`}
            aria-current={i === active || undefined}
            style={{
              width: `calc(88px + var(--space-2))`,
              height: `calc(110px + var(--space-2))`,
            }}
            onClick={() => show(i)}
          >
            <Image
              src={im.src}
              alt=""
              width={88}
              height={110}
              sizes="88px"
              loading="eager"
              style={{ objectPosition: im.position }}
            />
          </button>
        ))}
      </div>
      <figure
        className="ph stage"
        onPointerEnter={(e) =>
          matchMedia("(hover: hover) and (pointer: fine)").matches &&
          e.currentTarget.classList.add("zoom")
        }
        onPointerLeave={(e) => e.currentTarget.classList.remove("zoom")}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty(
            "--zx",
            `${((e.clientX - r.left) / r.width) * 100}%`,
          );
          e.currentTarget.style.setProperty(
            "--zy",
            `${((e.clientY - r.top) / r.height) * 100}%`,
          );
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse")
            swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - start.y))
            show(active + (dx < 0 ? 1 : -1));
        }}
      >
        {images.map((im, i) => (
          <Image
            key={im.src}
            src={im.src}
            alt={im.alt}
            fill
            priority={i === 0}
            className={clsx(i === active && "on")}
            aria-hidden={i !== active}
            sizes="(max-width: 860px) 80vw, 46vw"
            style={{ objectPosition: im.position }}
          />
        ))}
        {product.flag && (
          <p className="flag" aria-live="polite">
            {product.flag}
          </p>
        )}
        <figcaption className="count" aria-live="polite">
          {active + 1} / {count}
        </figcaption>
      </figure>
    </div>
  );
}

/** Size, finish, add to bag, wishlist and the delivery check, plus the sticky bar on phones. */
export function BuyBox({ product }: { product: Product }) {
  const add = useShop((s) => s.add);
  const openBag = useShop((s) => s.openBag);
  const toggleWish = useShop((s) => s.toggleWish);
  const wished = useShop((s) => s.wishlist.includes(product.id));
  const [size, setSize] = useState(
    product.sizes?.[Math.min(1, product.sizes.length - 1)],
  );
  const [finish, setFinish] = useState<Finish | undefined>(
    product.finishes?.[0],
  );
  const [added, setAdded] = useState(false);
  const currency = useShop((s) => s.currency);
  const { wishlist, deliveryCheck, stickyAddToCart, sizeGuide, promises } =
    useShopConfig();
  const [country, setCountry] = useState<string>();
  const [deliver, setDeliver] = useState<string>();
  const [checking, startCheck] = useTransition();
  const shipTo =
    country ?? COUNTRIES.find((c) => c.currency === currency)?.code ?? "IN";
  const [sticky, setSticky] = useState(false);
  const mainAdd = useRef<HTMLButtonElement>(null);
  const [showEnquiry, setShowEnquiry] = useState(false);
  const [enquiryPending, setEnquiryPending] = useState(false);
  const [enquiryResult, setEnquiryResult] = useState<{
    ok: boolean;
    error?: string;
    enquiryId?: string;
  } | null>(null);

  // Find the selected variant for pricing & inventory
  const selectedVariant = useMemo(() => {
    if (!product.variants || !size || !finish) return null;
    return (
      product.variants.find((v) => v.size === size && v.finish === finish) ??
      null
    );
  }, [product.variants, size, finish]);

  // Use variant prices if available, fallback to product prices
  const displayPrices = selectedVariant?.priced
    ? selectedVariant.prices
    : product.prices;
  const isPriced = selectedVariant?.priced ?? product.priced;
  const inventory = selectedVariant?.inventory ?? 0;
  const isOutOfStock = product.variants ? inventory <= 0 : !isPriced;

  useEffect(() => {
    const el = mainAdd.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) =>
      setSticky(!e.isIntersecting && e.boundingClientRect.top < 0),
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const addToBag = () => {
    if (isOutOfStock) return;
    add({
      id: selectedVariant?.id ?? product.id,
      slug: product.slug,
      name: product.name,
      line: product.line,
      image: selectedVariant?.images?.[0] ?? product.images[0],
      prices: displayPrices,
      size,
      finish,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
    toast("Added to your bag", {
      action: { label: "View bag", onClick: () => openBag(true) },
    });
  };

  return (
    <>
      <div className="price-row">
        <Price prices={displayPrices} className="price" />
      </div>
      {product.finishes && product.finishes.length > 1 && (
        <fieldset className="opt" id="finish" aria-label="Finish selection">
          <legend className="opt-head">Finish</legend>
          <div
            className="finishes"
            style={{
              gap: `--space-2`,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(60px, 1fr))",
            }}
          >
            {product.finishes.map((f) => (
              <label key={f} style={{ flex: "1 0 calc(33% - var(--space-2))" }}>
                <input
                  type="radio"
                  name="finish"
                  value={f}
                  checked={finish === f}
                  onChange={() => setFinish(f)}
                  disabled={product.variants?.some(
                    (v) => v.finish === f && v.inventory <= 0,
                  )}
                  style={{
                    position: "absolute",
                    opacity: 0,
                    pointerEvents: "none",
                  }}
                />
                <span
                  className="finish-swatch"
                  style={{
                    backgroundColor: FINISH_SWATCHES[f],
                    borderColor: finish === f ? "currentColor" : "transparent",
                    width: "calc(33% - var(--space-2))",
                    height: `--space-16`,
                  }}
                >
                  <span className="finish-label">{FINISH_LABELS[f]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {product.sizes && (
        <fieldset className="opt" id="size" aria-label="Size selection">
          <legend className="opt-head">
            Ring size{" "}
            {sizeGuide.enabled && (
              <a href="#size-guide" style={{ fontSize: `--text-sm` }}>
                Size guide
              </a>
            )}
          </legend>
          <div
            className="sizes"
            style={{
              gap: `--space-2`,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(44px, 1fr))",
            }}
          >
            {product.sizes.map((s) => (
              <label key={s} style={{ flex: "1 0 calc(20% - var(--space-2))" }}>
                <input
                  type="radio"
                  name="size"
                  value={s}
                  checked={size === s}
                  onChange={() => setSize(s)}
                  disabled={product.variants?.some(
                    (v) =>
                      v.size === s && v.finish === finish && v.inventory <= 0,
                  )}
                  style={{
                    position: "absolute",
                    opacity: 0,
                    pointerEvents: "none",
                  }}
                />
                <span>{s}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {isOutOfStock && (
        <div className="out-of-stock" aria-live="polite">
          <p className="stock-out">
            This product is Out of stock, drop us a quick enquiry on this for a
            special request
          </p>
          <button
            type="button"
            className="enquiry-toggle"
            onClick={() => setShowEnquiry(true)}
          >
            Drop us a quick enquiry
          </button>
        </div>
      )}

      {showEnquiry && isOutOfStock && (
        <EnquiryForm
          product={product}
          selectedSize={size}
          selectedFinish={finish}
          onSubmit={async (formData) => {
            setEnquiryPending(true);
            const result = await submitEnquiry(undefined, formData);
            setEnquiryResult(result);
            setEnquiryPending(false);
            if (result.ok) {
              setShowEnquiry(false);
              setEnquiryResult(null);
            }
          }}
          result={enquiryResult}
          pending={enquiryPending}
          onClose={() => setShowEnquiry(false)}
        />
      )}
      <div className="cta">
        <PillButton
          tone="dark"
          icon={added ? "check" : "arrow"}
          ref={mainAdd}
          type="button"
          data-state={added ? "added" : undefined}
          disabled={!isPriced || isOutOfStock}
          onClick={addToBag}
        >
          {added && isPriced
            ? "Added to bag"
            : isOutOfStock
              ? "Out of stock"
              : "Add to your bag"}
        </PillButton>
        {wishlist && (
          <button
            type="button"
            className="icon-btn"
            aria-pressed={wished}
            aria-label="Save to wishlist"
            onClick={() =>
              toast(
                toggleWish(product.id)
                  ? "Saved to your wishlist"
                  : "Removed from your wishlist",
              )
            }
          >
            <Icon name="heart" />
          </button>
        )}
      </div>
      {deliveryCheck && (
        <>
          <form
            className="deliver"
            onSubmit={(e) => {
              e.preventDefault();
              const v = new FormData(e.currentTarget)
                .get("pin")
                ?.toString()
                .trim();
              if (!v) return setDeliver("Enter a PIN code or postcode first.");
              setDeliver(undefined);
              startCheck(async () =>
                setDeliver(deliveryMessage(await checkDelivery(shipTo, v))),
              );
            }}
          >
            <Icon name="box" />
            <label htmlFor="pin">Deliver to</label>
            <select
              aria-label="Country"
              value={shipTo}
              onChange={(e) => {
                setCountry(e.target.value);
                setDeliver(undefined);
              }}
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
            <input
              id="pin"
              name="pin"
              placeholder="PIN or postcode"
              spellCheck={false}
              autoComplete="postal-code"
              aria-describedby="deliver-msg"
            />
            <button type="submit" disabled={checking}>
              {checking ? "Checking" : "Check"}
            </button>
          </form>
          <p className="deliver-msg" id="deliver-msg" aria-live="polite">
            {deliver}
          </p>
        </>
      )}

      {promises.length > 0 && (
        <ul className="promises">
          {promises.map((p) => {
            const icon = promiseIcon(p.icon);
            return (
              <li key={p.title}>
                {icon && <Icon name={icon} />}
                <div>
                  <b>{p.title}</b>
                  {p.text && <span>{p.text}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {stickyAddToCart && (
        <div
          className={`sticky-buy${sticky ? " on" : ""}`}
          aria-hidden={!sticky}
        >
          <Image
            src={selectedVariant?.images?.[0]?.src ?? product.images[0].src}
            alt=""
            width={44}
            height={44}
          />
          <div>
            <b>{product.name}</b>
            <span>
              <Price prices={displayPrices} />
            </span>
          </div>
          <PillButton
            tone="dark"
            type="button"
            tabIndex={sticky ? 0 : -1}
            disabled={!isPriced || isOutOfStock}
            onClick={addToBag}
          >
            {isOutOfStock ? "Out of stock" : "Add to bag"}
          </PillButton>
        </div>
      )}
    </>
  );
}

/** Enquiry form modal for out-of-stock products. */
function EnquiryForm({
  product,
  selectedSize,
  selectedFinish,
  onSubmit,
  result,
  pending,
  onClose,
}: {
  product: Product;
  selectedSize?: string;
  selectedFinish?: Finish;
  onSubmit: (formData: FormData) => Promise<void>;
  result: { ok: boolean; error?: string; enquiryId?: string } | null;
  pending: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (errors[e.target.name]) {
      setErrors((prev) => ({ ...prev, [e.target.name]: "" }));
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!form.name.trim()) newErrors.name = "Name is required";
    if (!form.email.trim()) newErrors.email = "Email is required";
    else if (!form.email.includes("@"))
      newErrors.email = "Please enter a valid email";
    if (form.phone && !/^\+?[0-9]{7,15}$/.test(form.phone)) {
      newErrors.phone = "Please enter a valid phone number";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const formData = new FormData();
    formData.set("productSlug", product.slug);
    formData.set("productName", product.name);
    if (selectedSize) formData.set("size", selectedSize);
    if (selectedFinish) formData.set("finish", selectedFinish);
    formData.set("name", form.name);
    formData.set("email", form.email);
    if (form.phone.trim()) formData.set("phone", form.phone.trim());
    if (form.message.trim()) formData.set("message", form.message.trim());

    await onSubmit(formData);
  };

  return (
    <div
      className="enquiry-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enquiry-title"
    >
      <button type="button" className="enquiry-backdrop" onClick={onClose} />
      <div className="enquiry-form">
        <h2 id="enquiry-title">Enquiry about {product.name}</h2>
        {selectedSize && selectedFinish && (
          <p className="enquiry-variant">
            Size: {selectedSize}, Finish: {FINISH_LABELS[selectedFinish]}
          </p>
        )}
        {result?.ok && (
          <p className="enquiry-success">
            ✓ Enquiry sent! We&apos;ll get back to you shortly.
          </p>
        )}
        {result && !result.ok && (
          <p className="enquiry-error">{result.error}</p>
        )}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="enquiry-name">Name *</label>
            <input
              id="enquiry-name"
              name="name"
              type="text"
              value={form.name}
              onChange={handleChange}
              disabled={pending}
              className={errors.name ? "error" : undefined}
            />
            {errors.name && <span className="error-msg">{errors.name}</span>}
          </div>
          <div className="form-group">
            <label htmlFor="enquiry-email">Email *</label>
            <input
              id="enquiry-email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              disabled={pending}
              className={errors.email ? "error" : undefined}
            />
            {errors.email && <span className="error-msg">{errors.email}</span>}
          </div>
          <div className="form-group">
            <label htmlFor="enquiry-phone">Phone</label>
            <input
              id="enquiry-phone"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              disabled={pending}
              className={errors.phone ? "error" : undefined}
            />
            {errors.phone && <span className="error-msg">{errors.phone}</span>}
          </div>
          <div className="form-group">
            <label htmlFor="enquiry-message">Message</label>
            <textarea
              id="enquiry-message"
              name="message"
              value={form.message}
              onChange={handleChange}
              disabled={pending}
              rows={4}
            />
          </div>
          <div className="enquiry-actions">
            <button type="button" onClick={onClose} disabled={pending}>
              Cancel
            </button>
            <button type="submit" disabled={pending}>
              {pending ? "Sending..." : "Send enquiry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function deliveryMessage(r: DeliveryCheck): string {
  switch (r.status) {
    case "ok": {
      const { minDays: a, maxDays: b } = r;
      const when =
        a != null && b != null
          ? a === b
            ? ` in about ${a} ${a === 1 ? "day" : "days"}`
            : ` in ${a} to ${b} days`
          : "";
      return `We deliver to this address${when}.`;
    }
    case "no-service":
      return "We don’t deliver to this address yet.";
    case "free-form":
      return "Your delivery date is shown at checkout.";
    case "bad-code":
      return r.message;
    default:
      return "We couldn’t check just now. Your delivery date is shown at checkout.";
  }
}
