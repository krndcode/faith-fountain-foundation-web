"use client";

import React, { useRef, useState } from "react";
import { Loader2, AlertCircle, ShieldCheck, Heart } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export interface PaystackReceiptDetails {
  reference: string;
  transactionId?: string;
  amount: number;
  currency: string;
  donorEmail?: string;
}

interface PaystackCheckoutProps {
  amount: number;
  currency: string;
  email: string;
  name?: string;
  phone?: string;
  message?: string;
  onSuccess: (details: PaystackReceiptDetails) => void;
  onError: (error: string) => void;
  onCancel: () => void;
}

type InitializeResponse = {
  reference: string;
  accessCode: string;
  authorizationUrl: string;
  publicKey: string;
  error?: string;
  details?: Record<string, string[]>;
};

export function PaystackCheckout({
  amount,
  currency,
  email,
  name,
  phone,
  message,
  onSuccess,
  onError,
  onCancel,
}: PaystackCheckoutProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [internalError, setInternalError] = useState<string | null>(null);
  const lockRef = useRef(false);

  const verifyReference = async (reference: string) => {
    setStatusText("Confirming your payment with Paystack...");

    const response = await fetch("/api/paystack/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || !result.success) {
      throw new Error(
        result.error ||
          "We could not confirm the payment yet. If you were charged, please keep your reference and contact us."
      );
    }

    onSuccess({
      reference: result.data.reference,
      transactionId: result.data.transactionId,
      amount: Number(result.data.amount),
      currency: result.data.currency,
      donorEmail: result.data.donorEmail || email,
    });
  };

  const startCheckout = async (mode: "popup" | "redirect") => {
    if (lockRef.current) return;
    lockRef.current = true;
    setIsProcessing(true);
    setInternalError(null);
    setStatusText("Preparing your secure Paystack checkout...");

    try {
      const response = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          currency,
          email,
          name,
          phone,
          message,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as InitializeResponse;

      if (!response.ok || !data.accessCode) {
        throw new Error(
          data.error ||
            "We could not start the secure checkout. Please try again or contact us."
        );
      }

      if (mode === "redirect") {
        window.location.assign(data.authorizationUrl);
        return;
      }

      try {
        const { default: PaystackPop } = await import("@paystack/inline-js");
        const popup = new PaystackPop();

        setStatusText("Complete your gift in the secure Paystack window...");

        popup.resumeTransaction(data.accessCode, {
          onSuccess: async (transaction) => {
            try {
              await verifyReference(transaction.reference || data.reference);
            } catch (error) {
              const text =
                error instanceof Error
                  ? error.message
                  : "Payment verification failed.";
              setInternalError(text);
              onError(text);
            } finally {
              setIsProcessing(false);
              setStatusText(null);
              lockRef.current = false;
            }
          },
          onCancel: () => {
            setIsProcessing(false);
            setStatusText(null);
            lockRef.current = false;
            onCancel();
          },
          onError: (error) => {
            const text =
              error?.message ||
              "Paystack could not open the secure checkout window.";
            setInternalError(text);
            setIsProcessing(false);
            setStatusText(null);
            lockRef.current = false;
            onError(text);
          },
        });
      } catch (popupError) {
        // If the popup library cannot load, fall back to Paystack's hosted
        // checkout page instead of leaving the donor stuck.
        console.warn("Paystack popup unavailable, redirecting:", popupError);
        window.location.assign(data.authorizationUrl);
      }
    } catch (error) {
      const text =
        error instanceof Error
          ? error.message
          : "Could not start the Paystack checkout.";
      setInternalError(text);
      setIsProcessing(false);
      setStatusText(null);
      lockRef.current = false;
      onError(text);
    }
  };

  return (
    <div className="w-full space-y-4">
      {internalError && (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3 text-red-800 text-sm"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <span>{internalError}</span>
        </div>
      )}

      {isProcessing && (
        <div className="flex items-center justify-center py-4 gap-3 text-brand-forest">
          <Loader2 className="w-6 h-6 animate-spin text-brand-growth" />
          <span className="text-sm font-semibold">
            {statusText || "Connecting to Paystack..."}
          </span>
        </div>
      )}

      <div
        className={`transition-opacity ${
          isProcessing ? "opacity-50 pointer-events-none" : "opacity-100"
        }`}
      >
        <div className="p-5 sm:p-6 bg-brand-ivory/60 border border-brand-border rounded-xl space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-brand-border/70">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-charcoal-muted">
                Secure Donation
              </p>
              <p className="font-serif text-2xl font-bold text-brand-forest">
                {formatCurrency(amount, currency)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-brand-charcoal-muted">Processor</p>
              <p className="text-sm font-bold text-brand-forest">Paystack</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => startCheckout("popup")}
            disabled={isProcessing}
            className="w-full py-3.5 px-6 rounded-xl bg-brand-growth hover:bg-brand-growth-hover text-white font-bold text-base shadow-soft hover:shadow transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Heart className="w-5 h-5 fill-current" />
                Donate Now with Paystack
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => startCheckout("redirect")}
            disabled={isProcessing}
            className="w-full text-center text-xs font-semibold text-brand-growth hover:underline disabled:opacity-60"
          >
            Having trouble? Continue on Paystack&apos;s secure page
          </button>
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 text-xs text-brand-charcoal-muted pt-1">
        <ShieldCheck className="w-4 h-4 text-brand-growth" />
        <span>
          Secure 256-bit encrypted checkout powered by Paystack. Your card
          details never touch our servers.
        </span>
      </div>
    </div>
  );
}
