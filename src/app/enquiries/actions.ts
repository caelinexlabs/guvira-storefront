"use server";

import {
  type CreateEnquiryData,
  createEnquiry,
  type EnquiryResult,
} from "@/lib/caelinex/enquiry";

const ORG_ID = process.env.CAELINEX_ORGANIZATION_ID;

/** Server action to create an enquiry for an out-of-stock product.
 *  This is called from the client-side form and uses the Admin API.
 *
 *  @param prevState - Previous state (unused, for React Server Actions)
 *  @param formData - Form data containing the enquiry details
 *  @returns The result of the enquiry creation
 */
export async function submitEnquiry(
  _prevState: unknown,
  formData: FormData,
): Promise<EnquiryResult> {
  if (!ORG_ID) {
    return { ok: false, error: "Service not configured" };
  }

  const productSlug = formData.get("productSlug") as string;
  const productName = formData.get("productName") as string;
  const size = (formData.get("size") as string) || undefined;
  const finish = (formData.get("finish") as string) || undefined;
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const phone = (formData.get("phone") as string) || undefined;
  const message = (formData.get("message") as string) || undefined;

  const data: CreateEnquiryData = {
    productSlug,
    productName,
    size,
    finish,
    name,
    email,
    phone,
    message,
  };

  // Basic validation
  if (!name || !email) {
    return { ok: false, error: "Name and email are required" };
  }

  // Email format validation (basic)
  if (!email.includes("@")) {
    return { ok: false, error: "Please enter a valid email address" };
  }

  return createEnquiry(ORG_ID, data);
}
