import { NextRequest, NextResponse } from "next/server";
import { verifyTransactionSchema } from "@/lib/validation/donation";
import {
  isPaystackConfigured,
  verifyPaystackTransaction,
} from "@/lib/paystack/server";
import { recordPaystackTransaction } from "@/lib/paystack/record";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Verify a Paystack transaction on the server.
 *
 * The browser callback is only a hint that the donor finished the checkout.
 * This endpoint asks Paystack directly, checks the status, amount, and
 * currency, and only then marks the donation COMPLETED.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const validation = verifyTransactionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid verification request",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    if (!isPaystackConfigured()) {
      return NextResponse.json(
        { error: "Paystack is not configured on the server." },
        { status: 503 }
      );
    }

    const transaction = await verifyPaystackTransaction(
      validation.data.reference
    );

    if (transaction.status !== "success") {
      const failedStatus =
        transaction.status === "failed" || transaction.status === "abandoned"
          ? "FAILED"
          : "PENDING";

      await recordPaystackTransaction(transaction, failedStatus);

      return NextResponse.json(
        {
          error:
            transaction.gateway_response ||
            "The payment was not completed. No donation has been recorded as successful.",
          status: transaction.status,
        },
        { status: 402 }
      );
    }

    const recorded = await recordPaystackTransaction(transaction, "COMPLETED");

    return NextResponse.json({
      success: true,
      data: {
        reference: transaction.reference,
        transactionId: transaction.id ? String(transaction.id) : undefined,
        amount: recorded.amount,
        currency: recorded.currency,
        status: "COMPLETED",
        channel: transaction.channel,
        paidAt: transaction.paid_at,
        donorEmail: transaction.customer?.email,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not verify the Paystack transaction.";
    console.error("Paystack verify endpoint failed:", error);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
