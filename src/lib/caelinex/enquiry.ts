import "server-only";

/** Result of creating an enquiry. */
export type EnquiryResult =
  | { ok: true; enquiryId: string }
  | {
      ok: false;
      error: string;
    };

/** Data for creating an enquiry about an out-of-stock item. */
export type CreateEnquiryData = {
  /** Product slug for identification. */
  productSlug: string;
  /** Product name for the subject. */
  productName: string;
  /** Selected size (if applicable). */
  size?: string;
  /** Selected finish (if applicable). */
  finish?: string;
  /** Enquirer's name. */
  name: string;
  /** Enquirer's email. */
  email: string;
  /** Enquirer's phone number. */
  phone?: string;
  /** Additional message from the enquirer. */
  message?: string;
};

const BASE = process.env.CAELINEX_API_URL?.replace(/\/+$/, "");
const ADMIN_KEY = process.env.CAELINEX_ADMIN_KEY;

/** Creates an enquiry for an out-of-stock product. Uses the Admin API
 *  which requires authentication - this must be called from a server action.
 */
export async function createEnquiry(
  orgId: string,
  data: CreateEnquiryData,
): Promise<EnquiryResult> {
  if (!BASE || !ADMIN_KEY) {
    return { ok: false, error: "Service not configured" };
  }

  const subject = `${data.productName} - Out of Stock Enquiry`;
  const descriptionLines = [
    `Product: ${data.productName} (${data.productSlug})`,
  ];

  if (data.size) {
    descriptionLines.push(`Size: ${data.size}`);
  }
  if (data.finish) {
    descriptionLines.push(`Finish: ${data.finish}`);
  }
  if (data.message) {
    descriptionLines.push(`\nMessage: ${data.message}`);
  }

  try {
    const res = await fetch(`${BASE}/v1/organizations/${orgId}/enquiries`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-admin-key": ADMIN_KEY,
      },
      body: JSON.stringify({
        contact: {
          name: data.name,
          email: data.email,
          phone: data.phone,
        },
        subject,
        description: descriptionLines.join("\n"),
        source: "WEBSITE",
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: err?.message || `HTTP ${res.status}`,
      };
    }

    const result = await res.json();
    return { ok: true, enquiryId: result?.data?.id || "unknown" };
  } catch (_e) {
    return { ok: false, error: "Network error" };
  }
}
