import { NextRequest, NextResponse } from "next/server";
import { captureOrderSchema } from "@/lib/validation/donation";
import { capturePayPalOrder, isPayPalConfigured } from "@/lib/paypal/server";
import { saveDonation } from "@/lib/content";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validation = captureOrderSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid capture request",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { orderId } = validation.data;

    // Sandbox simulation is only available outside production. Without real
    // credentials in production the endpoint refuses to invent a donation.
    const allowSimulation =
      process.env.NODE_ENV !== "production" && !isPayPalConfigured();

    if (!isPayPalConfigured() && !allowSimulation) {
      return NextResponse.json(
        {
          error:
            "PayPal is not configured. Add NEXT_PUBLIC_PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET.",
        },
        { status: 503 }
      );
    }

    if (allowSimulation || orderId.startsWith("SANDBOX-MOCK-ORDER-")) {
      if (!allowSimulation) {
        return NextResponse.json(
          { error: "Invalid PayPal order reference." },
          { status: 400 }
        );
      }

      const mockResult = {
        orderId,
        captureId: `SIM-CAPTURE-${Date.now()}`,
        amount: body.amount || 50,
        currency: body.currency || "CAD",
        status: "COMPLETED" as const,
        donorEmail: body.donorEmail || "donor@example.com",
        donorName: body.donorName || "Kind Supporter",
      };

      await saveDonation({
        paypalOrderId: mockResult.orderId,
        paypalCaptureId: mockResult.captureId,
        amount: mockResult.amount,
        currency: mockResult.currency,
        status: "COMPLETED",
        donorEmail: mockResult.donorEmail,
        donorName: mockResult.donorName,
      });

      return NextResponse.json({
        success: true,
        isSimulated: true,
        data: mockResult,
      });
    }

    // Live or real Sandbox capture via PayPal API
    const captureResult = await capturePayPalOrder(orderId);

    // Only record if successfully captured
    if (captureResult.status === "COMPLETED") {
      await saveDonation({
        paypalOrderId: captureResult.orderId,
        paypalCaptureId: captureResult.captureId,
        amount: captureResult.amount,
        currency: captureResult.currency,
        status: captureResult.status,
        donorEmail: captureResult.donorEmail,
        donorName: captureResult.donorName,
      });
    }

    return NextResponse.json({
      success: true,
      data: captureResult,
    });
  } catch (error: any) {
    console.error("Error in capture-order endpoint:", error);
    return NextResponse.json(
      { error: error.message || "Failed to capture payment" },
      { status: 500 }
    );
  }
}
