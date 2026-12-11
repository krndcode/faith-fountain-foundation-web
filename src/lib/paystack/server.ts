/**
 * Paystack server-side service.
 *
 * The secret key must never reach the browser. Every transaction is created
 * and verified here, and webhook payloads are authenticated with Paystack's
 * HMAC-SHA512 signature before any record is changed.
 */

import crypto from "crypto";

const PAYSTACK_BASE_URL = "https://api.paystack.co";

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || "";
const PAYSTACK_PUBLIC_KEY = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || "";

const PLACEHOLDER_SECRETS = new Set([
  "",
  "your-paystack-secret-key",
  "sk_test_placeholder",
  "sk_live_placeholder",
]);

const PLACEHOLDER_PUBLIC_KEYS = new Set([
  "",
  "your-paystack-public-key",
  "pk_test_placeholder",
  "pk_live_placeholder",
]);

export type PaystackMode = "test" | "live";

export function isPaystackConfigured(): boolean {
  return (
    !PLACEHOLDER_SECRETS.has(PAYSTACK_SECRET_KEY) &&
    PAYSTACK_SECRET_KEY.startsWith("sk_") &&
    !PLACEHOLDER_PUBLIC_KEYS.has(PAYSTACK_PUBLIC_KEY) &&
    PAYSTACK_PUBLIC_KEY.startsWith("pk_")
  );
}

export function getPaystackMode(): PaystackMode {
  return PAYSTACK_SECRET_KEY.startsWith("sk_live_") ? "live" : "test";
}

export function getPaystackPublicKey(): string {
  return PAYSTACK_PUBLIC_KEY;
}

/**
 * Paystack amounts are integers in the currency's subunit (pesewas for GHS,
 * cents for CAD/USD/GBP/EUR). Keep the conversion in one place so a floating
 * point amount can never reach Paystack.
 */
export function toSubunit(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Donation amount must be a positive number.");
  }

  const subunit = Math.round(amount * 100);

  if (!Number.isSafeInteger(subunit) || subunit <= 0) {
    throw new Error("Donation amount is outside the supported range.");
  }

  return subunit;
}

export function fromSubunit(subunit: number): number {
  return Math.round(Number(subunit || 0)) / 100;
}

interface PaystackEnvelope<T> {
  status: boolean;
  message: string;
  data: T;
}

async function paystackRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  if (!isPaystackConfigured()) {
    throw new Error(
      "Paystack is not configured. Add PAYSTACK_SECRET_KEY and NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY to the environment."
    );
  }

  const response = await fetch(`${PAYSTACK_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => null)) as
    | PaystackEnvelope<T>
    | null;

  if (!response.ok || !payload?.status) {
    const message =
      payload?.message ||
      `Paystack request failed with HTTP ${response.status}`;
    console.error("Paystack API error:", path, message);
    throw new Error(message);
  }

  return payload.data;
}

export interface InitializeTransactionParams {
  amount: number;
  currency: string;
  email: string;
  reference: string;
  name?: string;
  phone?: string;
  message?: string;
  callbackUrl?: string;
}

export interface InitializedTransaction {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export async function initializePaystackTransaction(
  params: InitializeTransactionParams
): Promise<InitializedTransaction> {
  const metadata = {
    source: "faith-fountain-foundation-web",
    donor_name: params.name || undefined,
    donor_phone: params.phone || undefined,
    donor_message: params.message || undefined,
    custom_fields: [
      {
        display_name: "Donation",
        variable_name: "donation",
        value: "Faith Fountain Foundation charitable donation",
      },
    ],
  };

  return paystackRequest<InitializedTransaction>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      amount: String(toSubunit(params.amount)),
      currency: params.currency,
      email: params.email,
      reference: params.reference,
      ...(params.callbackUrl ? { callback_url: params.callbackUrl } : {}),
      metadata: JSON.stringify(metadata),
    }),
  });
}

export interface VerifiedTransaction {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at?: string;
  channel?: string;
  gateway_response?: string;
  customer?: {
    email?: string;
    first_name?: string | null;
    last_name?: string | null;
    phone?: string | null;
  };
  metadata?: unknown;
}

export async function verifyPaystackTransaction(
  reference: string
): Promise<VerifiedTransaction> {
  return paystackRequest<VerifiedTransaction>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
    { method: "GET" }
  );
}

/**
 * Paystack signs the raw request body with HMAC-SHA512 using the secret key
 * and sends the hex digest in the `x-paystack-signature` header.
 */
export function verifyPaystackWebhookSignature(
  rawBody: string,
  signature: string | null
): boolean {
  if (!signature || !PAYSTACK_SECRET_KEY) return false;

  const expected = crypto
    .createHmac("sha512", PAYSTACK_SECRET_KEY)
    .update(rawBody, "utf8")
    .digest("hex");

  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(signature, "utf8");

  if (expectedBuffer.length !== receivedBuffer.length) return false;

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export function getPaystackWebhookUrl(siteUrl: string): string {
  return `${siteUrl.replace(/\/$/, "")}/api/paystack/webhook`;
}
