import { getDonationByReference, saveDonation } from "@/lib/content";
import { fromSubunit, type VerifiedTransaction } from "./server";

interface DonorMetadata {
  donor_name?: unknown;
  donor_phone?: unknown;
  donor_message?: unknown;
}

function parseMetadata(metadata: unknown): DonorMetadata {
  if (!metadata) return {};

  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata) as DonorMetadata;
    } catch {
      return {};
    }
  }

  if (typeof metadata === "object") return metadata as DonorMetadata;

  return {};
}

function asString(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  return text || undefined;
}

function customerName(transaction: VerifiedTransaction): string | undefined {
  const parts = [
    transaction.customer?.first_name,
    transaction.customer?.last_name,
  ]
    .map((part) => (part ? String(part).trim() : ""))
    .filter(Boolean);

  return parts.length > 0 ? parts.join(" ") : undefined;
}

/**
 * Persist a Paystack transaction exactly once per reference.
 *
 * The verify endpoint and the webhook can both arrive for the same payment, so
 * this function is intentionally idempotent. It also cross-checks the amount
 * stored at initialization against the amount Paystack actually charged.
 */
export async function recordPaystackTransaction(
  transaction: VerifiedTransaction,
  status: "COMPLETED" | "FAILED" | "PENDING"
): Promise<{ ok: boolean; amount: number; currency: string }> {
  const reference = asString(transaction.reference);
  if (!reference) {
    throw new Error("Paystack transaction did not include a reference.");
  }

  const amount = fromSubunit(transaction.amount);
  const currency = (transaction.currency || "GHS").toUpperCase();
  const metadata = parseMetadata(transaction.metadata);

  const existing = await getDonationByReference(reference);

  if (
    existing &&
    status === "COMPLETED" &&
    Math.round(existing.amount * 100) !== Math.round(transaction.amount)
  ) {
    // The payment succeeded, so record what Paystack actually charged; never
    // silently pretend the donor gave the originally requested amount.
    console.error("Paystack amount mismatch for reference", reference, {
      expected: existing.amount,
      received: amount,
      currency,
    });
  }

  await saveDonation({
    paystackReference: reference,
    paystackTransactionId: transaction.id ? String(transaction.id) : undefined,
    amount,
    currency,
    status,
    donorEmail:
      asString(transaction.customer?.email) || existing?.donorEmail || undefined,
    donorName:
      asString(metadata.donor_name) ||
      customerName(transaction) ||
      existing?.donorName ||
      undefined,
    donorPhone:
      asString(metadata.donor_phone) ||
      asString(transaction.customer?.phone) ||
      existing?.donorPhone ||
      undefined,
    donorMessage:
      asString(metadata.donor_message) || existing?.donorMessage || undefined,
    paidAt: transaction.paid_at || undefined,
  });

  return { ok: true, amount, currency };
}
