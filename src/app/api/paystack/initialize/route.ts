import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { initializeTransactionSchema } from "@/lib/validation/donation";
import {
  getPaystackPublicKey,
  initializePaystackTransaction,
  isPaystackConfigured,
} from "@/lib/paystack/server";
import { getSiteSettings, saveDonation } from "@/lib/content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function siteUrl(request: NextRequest): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    request.nextUrl.origin
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const validation = initializeTransactionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid donation parameters",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    if (!isPaystackConfigured()) {
      return NextResponse.json(
        {
          error:
            "Online giving is not available yet because Paystack is not configured on the server. Please contact us to arrange your gift.",
        },
        { status: 503 }
      );
    }

    const settings = await getSiteSettings();

    if (!settings.allowOnlineDonations) {
      return NextResponse.json(
        { error: "Online donations are temporarily paused." },
        { status: 403 }
      );
    }

    const { amount, currency, email, name, phone, message } = validation.data;

    if (!settings.supportedCurrencies.includes(currency)) {
      return NextResponse.json(
        {
          error:
            "That currency is not enabled for online giving. Please choose Ghanaian Cedi (GHS) or contact us for other arrangements.",
        },
        { status: 400 }
      );
    }

    const reference = `FFF-${Date.now()}-${crypto
      .randomUUID()
      .replace(/-/g, "")
      .slice(0, 12)}`;

    const initialized = await initializePaystackTransaction({
      amount,
      currency,
      email,
      reference,
      name,
      phone,
      message,
      callbackUrl: `${siteUrl(request)}/donate`,
    });

    // Store the pending record before handing the access code to the browser.
    // If this fails we do not start a checkout that cannot be reconciled.
    await saveDonation({
      paystackReference: initialized.reference || reference,
      amount,
      currency,
      status: "PENDING",
      donorEmail: email,
      donorName: name || undefined,
      donorPhone: phone || undefined,
      donorMessage: message || undefined,
    });

    return NextResponse.json(
      {
        reference: initialized.reference || reference,
        accessCode: initialized.access_code,
        authorizationUrl: initialized.authorization_url,
        publicKey: getPaystackPublicKey(),
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not start the Paystack transaction.";
    console.error("Paystack initialize endpoint failed:", error);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
