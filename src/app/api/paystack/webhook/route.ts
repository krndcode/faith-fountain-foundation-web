import { NextRequest, NextResponse } from "next/server";
import {
  verifyPaystackWebhookSignature,
  type VerifiedTransaction,
} from "@/lib/paystack/server";
import { recordPaystackTransaction } from "@/lib/paystack/record";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PaystackWebhookEvent {
  event?: string;
  data?: VerifiedTransaction;
}

/**
 * Paystack webhook receiver.
 *
 * Paystack retries webhooks, so every handler is idempotent. The signature is
 * validated against the raw request body before the event is trusted.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyPaystackWebhookSignature(rawBody, signature)) {
    console.warn("Rejected Paystack webhook with an invalid signature.");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: PaystackWebhookEvent;

  try {
    event = JSON.parse(rawBody) as PaystackWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const eventName = event.event || "";
  const transaction = event.data;

  if (!transaction?.reference) {
    return NextResponse.json({ received: true, ignored: true });
  }

  try {
    if (eventName === "charge.success" || eventName === "transaction.success") {
      if (transaction.status === "success") {
        await recordPaystackTransaction(transaction, "COMPLETED");
      } else {
        await recordPaystackTransaction(transaction, "PENDING");
      }
    } else if (
      eventName === "charge.failed" ||
      eventName === "transaction.failed"
    ) {
      await recordPaystackTransaction(transaction, "FAILED");
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Paystack webhook processing failed:", error);
    // Return a server error so Paystack retries the event.
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
