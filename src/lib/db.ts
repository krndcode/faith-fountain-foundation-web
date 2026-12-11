import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type {
  DonationRecord,
  Inquiry,
  Program,
  SiteSettings,
  Story,
} from "@/types";

/**
 * Lazily-created Neon Postgres HTTP client.
 *
 * The HTTP driver works in serverless and Node route handlers and does not
 * require a long-lived TCP connection. Every query is a single round trip.
 */
type NeonSql = NeonQueryFunction<false, false>;

let client: NeonSql | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getSql(): NeonSql {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error(
      "Neon Postgres is not configured. Add DATABASE_URL to your environment (run `neon env pull`)."
    );
  }

  if (!client) {
    client = neon(url);
  }

  return client;
}

/** Normalise a Postgres timestamp (or Date, or ISO string) to an ISO string. */
export function toIso(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();

  const raw = String(value).trim();
  if (!raw) return "";

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

/** Read a jsonb string array regardless of how the driver decoded it. */
export function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map(String);
      } catch {
        // fall through to a single-value treatment
      }
    }

    return [trimmed];
  }

  return [];
}

function toStringValue(value: unknown, fallback = ""): string {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

type Row = Record<string, any>;

export function mapStoryRow(row: Row): Story {
  const createdAt = toIso(row.created_at);
  const published = Boolean(row.published);
  const publishedAt =
    toIso(row.published_at) || (published ? createdAt : "");

  return {
    id: String(row.id),
    slug: toStringValue(row.slug),
    title: toStringValue(row.title),
    summary: toStringValue(row.summary),
    content: toStringValue(row.content),
    featuredImage: row.featured_image
      ? String(row.featured_image)
      : undefined,
    category: toStringValue(row.category, "General News"),
    author: toStringValue(row.author, "Faith Fountain Foundation Team"),
    published,
    publishedAt,
    createdAt,
    updatedAt: toIso(row.updated_at) || createdAt,
  };
}

export function mapProgramRow(row: Row): Program {
  return {
    id: String(row.id),
    slug: toStringValue(row.slug),
    title: toStringValue(row.title),
    shortDescription: toStringValue(row.short_description),
    fullDescription: toStringValue(row.full_description),
    objectives: toStringArray(row.objectives),
    activities: toStringArray(row.activities),
    howToSupport: toStringValue(row.how_to_support),
    imageKey: toStringValue(row.image_key, "educationSupport"),
    active: Boolean(row.active),
  };
}

export function mapInquiryRow(row: Row): Inquiry {
  const areaOfInterest = row.area_of_interest
    ? String(row.area_of_interest)
    : undefined;
  const status =
    row.status === "reviewed" || row.status === "responded"
      ? row.status
      : "new";

  return {
    id: String(row.id),
    type: row.type === "get-involved" ? "get-involved" : "contact",
    name: toStringValue(row.name),
    email: toStringValue(row.email),
    phone: row.phone ? String(row.phone) : undefined,
    subject: row.subject ? String(row.subject) : undefined,
    areaOfInterest: areaOfInterest as Inquiry["areaOfInterest"],
    message: toStringValue(row.message),
    privacyConsent: Boolean(row.privacy_consent),
    status,
    createdAt: toIso(row.created_at),
  };
}

export function mapDonationRow(row: Row): DonationRecord {
  const status =
    row.status === "PENDING" || row.status === "FAILED"
      ? row.status
      : "COMPLETED";

  const paystackReference = row.paystack_reference
    ? String(row.paystack_reference)
    : undefined;
  const provider: DonationRecord["provider"] =
    paystackReference || row.provider === "paystack" ? "paystack" : "paypal";

  return {
    id: String(row.id),
    provider,
    paypalOrderId: row.paypal_order_id
      ? String(row.paypal_order_id)
      : undefined,
    paypalCaptureId: row.paypal_capture_id
      ? String(row.paypal_capture_id)
      : undefined,
    paystackReference,
    paystackTransactionId: row.paystack_transaction_id
      ? String(row.paystack_transaction_id)
      : undefined,
    amount: Number(row.amount ?? 0),
    currency: toStringValue(row.currency, "GHS"),
    status,
    donorEmail: row.donor_email ? String(row.donor_email) : undefined,
    donorName: row.donor_name ? String(row.donor_name) : undefined,
    donorPhone: row.donor_phone ? String(row.donor_phone) : undefined,
    donorMessage: row.donor_message ? String(row.donor_message) : undefined,
    createdAt: toIso(row.created_at),
    paidAt: toIso(row.paid_at) || undefined,
  };
}

export function mapSettingsRow(row: Row): SiteSettings {
  return {
    id: row.id ? String(row.id) : "general",
    allowOnlineDonations: Boolean(row.allow_online_donations),
    supportedCurrencies: toStringArray(row.supported_currencies),
    defaultCurrency: toStringValue(row.default_currency, "GHS"),
    updatedAt: toIso(row.updated_at) || undefined,
  };
}
