import type {
  DonationRecord,
  Inquiry,
  Program,
  SiteSettings,
  Story,
} from "@/types";
import { initialPrograms } from "@/config/initial-programs";
import { initialStories } from "@/config/initial-stories";
import { defaultSiteSettings } from "@/config/site-settings";
import { getOnlineCurrencyCodes } from "@/config/currencies";
import {
  getSql,
  isDatabaseConfigured,
  mapDonationRow,
  mapProgramRow,
  mapSettingsRow,
  mapStoryRow,
} from "@/lib/db";

/* -------------------------------------------------------------------------- */
/* Public reads                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Fetch all published stories, newest first.
 *
 * The seed modules remain a resilient fallback if the database is unreachable
 * so the public site never renders an empty news section during an outage.
 */
export async function getPublishedStories(): Promise<Story[]> {
  if (!isDatabaseConfigured()) {
    return initialStories.filter((story) => story.published);
  }

  try {
    const sql = getSql();
    const rows = await sql`
      select *
      from stories
      where published = true
      order by coalesce(published_at, created_at) desc
    `;

    return rows.map(mapStoryRow);
  } catch (error) {
    console.warn(
      "Could not retrieve stories from Neon Postgres, using initial dataset:",
      error
    );
    return initialStories.filter((story) => story.published);
  }
}

/** Fetch a single story by its URL slug. */
export async function getStoryBySlug(slug: string): Promise<Story | null> {
  if (!isDatabaseConfigured()) {
    return initialStories.find((story) => story.slug === slug) ?? null;
  }

  try {
    const sql = getSql();
    const rows = await sql`select * from stories where slug = ${slug} limit 1`;

    return rows[0] ? mapStoryRow(rows[0]) : null;
  } catch (error) {
    console.warn("Could not retrieve story by slug from Neon Postgres:", error);
    return initialStories.find((story) => story.slug === slug) ?? null;
  }
}

/** Fetch all active programs in their configured display order. */
export async function getPrograms(): Promise<Program[]> {
  if (!isDatabaseConfigured()) {
    return initialPrograms.filter((program) => program.active);
  }

  try {
    const sql = getSql();
    const rows = await sql`
      select *
      from programs
      where active = true
      order by sort_order asc, title asc
    `;

    return rows.map(mapProgramRow);
  } catch (error) {
    console.warn(
      "Could not retrieve programs from Neon Postgres, using initial programs:",
      error
    );
    return initialPrograms.filter((program) => program.active);
  }
}

/** Fetch a single active program by its URL slug. */
export async function getProgramBySlug(slug: string): Promise<Program | null> {
  const programs = await getPrograms();
  return programs.find((program) => program.slug === slug) ?? null;
}

/**
 * Read the public site settings row written by the admin dashboard.
 * Falls back to the defaults when the row does not exist yet.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  if (!isDatabaseConfigured()) {
    return {
      ...defaultSiteSettings,
      supportedCurrencies: [...defaultSiteSettings.supportedCurrencies],
    };
  }

  try {
    const sql = getSql();
    const rows = await sql`select * from site_settings where id = 'general' limit 1`;

    if (!rows[0]) {
      return {
        ...defaultSiteSettings,
        supportedCurrencies: [...defaultSiteSettings.supportedCurrencies],
      };
    }

    const settings = mapSettingsRow(rows[0]);
    const allowed = new Set<string>(getOnlineCurrencyCodes());
    const configuredCurrencies = settings.supportedCurrencies.filter((code) =>
      allowed.has(code)
    );
    const supportedCurrencies =
      configuredCurrencies.length > 0
        ? configuredCurrencies
        : [...defaultSiteSettings.supportedCurrencies];
    const defaultCurrency = supportedCurrencies.includes(
      settings.defaultCurrency
    )
      ? settings.defaultCurrency
      : supportedCurrencies[0]!;

    return { ...settings, supportedCurrencies, defaultCurrency };
  } catch (error) {
    console.warn("Could not retrieve site settings from Neon Postgres:", error);
    return {
      ...defaultSiteSettings,
      supportedCurrencies: [...defaultSiteSettings.supportedCurrencies],
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Public writes                                                              */
/* -------------------------------------------------------------------------- */

/** Persist a contact or get-involved submission. */
export async function saveInquiry(
  inquiry: Omit<Inquiry, "id" | "createdAt" | "status">
): Promise<{ success: boolean; id?: string }> {
  const sql = getSql();

  const rows = await sql`
    insert into inquiries (
      type, name, email, phone, subject, area_of_interest, message, privacy_consent
    ) values (
      ${inquiry.type},
      ${inquiry.name},
      ${inquiry.email},
      ${inquiry.phone || null},
      ${inquiry.subject || null},
      ${inquiry.areaOfInterest || null},
      ${inquiry.message},
      ${inquiry.privacyConsent}
    )
    returning id
  `;

  const id = rows[0]?.id;
  if (!id) {
    throw new Error("Neon did not return an ID for the saved inquiry.");
  }

  return { success: true, id: String(id) };
}

/**
 * Persist a verified donation or create/refresh a pending Paystack record.
 *
 * Paystack references are unique, so replaying the same verification or
 * webhook returns the existing row instead of creating a duplicate. A record
 * that has already reached COMPLETED is never downgraded by a later PENDING or
 * FAILED event.
 */
export interface DonationInput {
  paystackReference: string;
  paystackTransactionId?: string;
  amount: number;
  currency: string;
  status: DonationRecord["status"];
  donorEmail?: string;
  donorName?: string;
  donorPhone?: string;
  donorMessage?: string;
  paidAt?: string;
}

export async function saveDonation(
  donation: DonationInput
): Promise<{ success: boolean; id?: string }> {
  const sql = getSql();

  const inserted = await sql`
    insert into donations (
      provider, paystack_reference, paystack_transaction_id, amount, currency,
      status, donor_email, donor_name, donor_phone, donor_message, paid_at
    ) values (
      'paystack',
      ${donation.paystackReference},
      ${donation.paystackTransactionId || null},
      ${donation.amount},
      ${donation.currency},
      ${donation.status},
      ${donation.donorEmail || null},
      ${donation.donorName || null},
      ${donation.donorPhone || null},
      ${donation.donorMessage || null},
      ${donation.paidAt || null}
    )
    on conflict (paystack_reference) do update set
      paystack_transaction_id = coalesce(
        excluded.paystack_transaction_id,
        donations.paystack_transaction_id
      ),
      status = case
        when donations.status = 'COMPLETED' then donations.status
        else excluded.status
      end,
      amount = case
        when donations.status = 'COMPLETED' then donations.amount
        else excluded.amount
      end,
      currency = case
        when donations.status = 'COMPLETED' then donations.currency
        else excluded.currency
      end,
      donor_email = coalesce(donations.donor_email, excluded.donor_email),
      donor_name = coalesce(donations.donor_name, excluded.donor_name),
      donor_phone = coalesce(donations.donor_phone, excluded.donor_phone),
      donor_message = coalesce(donations.donor_message, excluded.donor_message),
      paid_at = coalesce(donations.paid_at, excluded.paid_at)
    returning id
  `;

  if (inserted[0]) {
    return { success: true, id: String(inserted[0].id) };
  }

  const existing = await sql`
    select id from donations
    where paystack_reference = ${donation.paystackReference}
    limit 1
  `;

  console.warn(
    "Duplicate Paystack reference handled idempotently:",
    donation.paystackReference
  );

  return {
    success: true,
    id: existing[0]?.id ? String(existing[0].id) : undefined,
  };
}

/** Read a donation by Paystack reference for server-side amount checks. */
export async function getDonationByReference(
  reference: string
): Promise<DonationRecord | null> {
  const sql = getSql();
  const rows = await sql`
    select * from donations
    where paystack_reference = ${reference}
    limit 1
  `;

  if (!rows[0]) return null;

  return mapDonationRow(rows[0]);
}
