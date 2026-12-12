"use client";

import React, { useEffect, useMemo, useState } from "react";
import { siteConfig } from "@/config/site";
import {
  getCurrencyConfig,
  getOnlineCurrencyCodes,
} from "@/config/currencies";
import { formatCurrency } from "@/lib/utils";
import {
  PaystackCheckout,
  type PaystackReceiptDetails,
} from "./PaystackCheckout";
import {
  Heart,
  CheckCircle2,
  AlertCircle,
  Package,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Loader2,
} from "lucide-react";
import Link from "next/link";

export interface DonationFormProps {
  allowOnlineDonations?: boolean;
  supportedCurrencies?: string[];
  defaultCurrency?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function DonationForm({
  allowOnlineDonations = true,
  supportedCurrencies,
  defaultCurrency = "GHS",
}: DonationFormProps) {
  const onlineCurrencyCodes = useMemo(() => getOnlineCurrencyCodes(), []);

  const configuredCurrencyCodes = useMemo(() => {
    const requested =
      supportedCurrencies && supportedCurrencies.length > 0
        ? supportedCurrencies
        : [defaultCurrency];

    const enabled = siteConfig.donationCurrencies
      .map((currency) => currency.code)
      .filter(
        (code) =>
          onlineCurrencyCodes.includes(code) && requested.includes(code)
      );

    return enabled.length > 0 ? enabled : onlineCurrencyCodes;
  }, [defaultCurrency, onlineCurrencyCodes, supportedCurrencies]);

  const initialCurrency = configuredCurrencyCodes.includes(defaultCurrency)
    ? defaultCurrency
    : configuredCurrencyCodes[0] || "GHS";

  const [selectedCurrency, setSelectedCurrency] = useState(initialCurrency);
  const [selectedAmount, setSelectedAmount] = useState<number>(50);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [isCustom, setIsCustom] = useState(false);

  // Donor details
  const [email, setEmail] = useState("");
  const [donorName, setDonorName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  const [fieldErrors, setFieldErrors] = useState<{
    amount?: string;
    email?: string;
    currency?: string;
  }>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Flow states
  const [checkoutStep, setCheckoutStep] = useState<
    "select" | "checkout" | "success" | "cancelled"
  >("select");
  const [successDetails, setSuccessDetails] =
    useState<PaystackReceiptDetails | null>(null);
  const [isReturnVerifying, setIsReturnVerifying] = useState(false);

  const effectiveAmount = isCustom
    ? parseFloat(customAmount) || 0
    : selectedAmount;

  const blockedCurrencies = siteConfig.donationCurrencies.filter(
    (currency) => !configuredCurrencyCodes.includes(currency.code)
  );

  // A hosted Paystack checkout (or some payment channels) returns to
  // /donate?reference=... . Verify that reference on the server before showing
  // a receipt, then clean the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference") || params.get("trxref");

    if (!reference) return;

    window.history.replaceState({}, "", window.location.pathname);

    let cancelled = false;
    setIsReturnVerifying(true);
    setGeneralError(null);

    fetch("/api/paystack/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) {
          throw new Error(
            data.error ||
              "We could not verify that payment. If you were charged, please contact us with your reference."
          );
        }
        return data.data;
      })
      .then((data) => {
        if (cancelled) return;
        setSuccessDetails({
          reference: data.reference,
          transactionId: data.transactionId,
          amount: Number(data.amount),
          currency: data.currency,
          donorEmail: data.donorEmail,
        });
        setCheckoutStep("success");
      })
      .catch((error) => {
        if (cancelled) return;
        setGeneralError(
          error instanceof Error
            ? error.message
            : "We could not verify that payment."
        );
        setCheckoutStep("select");
      })
      .finally(() => {
        if (!cancelled) setIsReturnVerifying(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAmountSelect = (amount: number) => {
    setSelectedAmount(amount);
    setIsCustom(false);
    setCustomAmount("");
    setFieldErrors((current) => ({ ...current, amount: undefined }));
  };

  const handleCustomChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setCustomAmount(event.target.value);
    setIsCustom(true);
    setFieldErrors((current) => ({ ...current, amount: undefined }));
  };

  const handleProceedToPayment = () => {
    const errors: typeof fieldErrors = {};

    if (!configuredCurrencyCodes.includes(selectedCurrency)) {
      errors.currency =
        "Please select an online currency (Ghanaian Cedi) or contact us for other arrangements.";
    }

    if (isNaN(effectiveAmount) || effectiveAmount <= 0) {
      errors.amount = "Please select or enter a valid donation amount.";
    } else if (effectiveAmount < 1) {
      errors.amount = "Minimum donation amount is 1.00.";
    } else if (effectiveAmount > 10000) {
      errors.amount =
        "For gifts above 10,000, please contact our team directly for wire arrangements.";
    }

    if (!email.trim()) {
      errors.email = "Please enter your email address for the payment receipt.";
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = "Please enter a valid email address.";
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setGeneralError(null);
    setCheckoutStep("checkout");
  };

  const handleSuccess = (details: PaystackReceiptDetails) => {
    setSuccessDetails(details);
    setCheckoutStep("success");
  };

  const handleCancel = () => {
    setCheckoutStep("cancelled");
  };

  const handleReset = () => {
    setCheckoutStep("select");
    setSuccessDetails(null);
    setGeneralError(null);
    setFieldErrors({});
    setEmail("");
    setDonorName("");
    setPhone("");
    setMessage("");
  };

  if (!allowOnlineDonations) {
    return (
      <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-10 shadow-soft text-center space-y-5">
        <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <Heart className="w-7 h-7" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-brand-forest">
          Online Donations Are Temporarily Paused
        </h2>
        <p className="text-sm text-brand-charcoal-muted leading-relaxed max-w-md mx-auto">
          We are not accepting online card donations through the website right
          now. Please contact us to arrange a gift by bank transfer or mobile
          money, or explore other ways to support the foundation.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/contact"
            className="px-5 py-2.5 rounded-lg bg-brand-growth text-white hover:bg-brand-growth-hover font-semibold text-sm transition-colors"
          >
            Contact Us
          </Link>
          <Link
            href="/get-involved"
            className="px-5 py-2.5 rounded-lg border border-brand-forest text-brand-forest hover:bg-brand-forest/5 font-semibold text-sm transition-colors"
          >
            Other Ways to Give
          </Link>
        </div>
      </div>
    );
  }

  if (isReturnVerifying) {
    return (
      <div className="bg-white rounded-2xl border border-brand-border p-10 shadow-soft text-center space-y-5">
        <Loader2 className="w-10 h-10 animate-spin text-brand-growth mx-auto" />
        <h2 className="font-serif text-2xl font-bold text-brand-forest">
          Verifying Your Donation
        </h2>
        <p className="text-sm text-brand-charcoal-muted max-w-md mx-auto leading-relaxed">
          Please wait while we confirm your payment directly with Paystack. Do
          not close this page.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-10 shadow-soft">
      {/* SUCCESS CONFIRMATION STATE */}
      {checkoutStep === "success" && successDetails && (
        <div className="text-center py-6 space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-brand-growth flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-brand-growth-soft text-brand-growth">
              Payment Verified
            </span>
            <h2 className="font-serif text-3xl font-bold text-brand-forest">
              Thank You for Your Generosity!
            </h2>
            <p className="text-brand-charcoal-muted max-w-lg mx-auto text-sm leading-relaxed">
              Your charitable gift has been securely received. Because of your
              compassion, we can continue delivering learning materials,
              supporting residential care, easing hospital bills, and sharing
              Christ&apos;s hope.
            </p>
          </div>

          {/* Receipt Card */}
          <div className="max-w-md mx-auto p-5 bg-brand-ivory rounded-xl border border-brand-border text-left space-y-2.5 text-xs text-brand-charcoal">
            <div className="flex justify-between border-b border-brand-border/60 pb-2">
              <span className="text-brand-charcoal-muted">Donation Amount:</span>
              <span className="font-bold text-brand-forest text-sm">
                {formatCurrency(successDetails.amount, successDetails.currency)}
              </span>
            </div>
            <div className="flex justify-between border-b border-brand-border/60 pb-2">
              <span className="text-brand-charcoal-muted">Payment Processor:</span>
              <span className="font-medium text-brand-forest">Paystack</span>
            </div>
            <div className="flex justify-between border-b border-brand-border/60 pb-2">
              <span className="text-brand-charcoal-muted">
                Transaction Reference:
              </span>
              <span className="font-mono text-brand-charcoal break-all text-right">
                {successDetails.reference}
              </span>
            </div>
            {successDetails.donorEmail && (
              <div className="flex justify-between border-b border-brand-border/60 pb-2">
                <span className="text-brand-charcoal-muted">Receipt Email:</span>
                <span className="font-medium text-brand-forest break-all text-right">
                  {successDetails.donorEmail}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-brand-charcoal-muted">Beneficiary:</span>
              <span className="font-medium text-brand-forest">
                Faith Fountain Foundation
              </span>
            </div>
          </div>

          <p className="text-[11px] text-brand-charcoal-muted max-w-md mx-auto">
            Please keep this reference for your records. If you have any
            question about your gift, contact us with the transaction reference
            above.
          </p>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="px-6 py-2.5 rounded-lg border border-brand-forest text-brand-forest hover:bg-brand-forest/5 font-semibold text-sm transition-colors"
            >
              Make Another Donation
            </button>
            <Link
              href="/impact"
              className="px-6 py-2.5 rounded-lg bg-brand-growth text-white hover:bg-brand-growth-hover font-semibold text-sm transition-colors"
            >
              Explore Our Impact
            </Link>
          </div>
        </div>
      )}

      {/* CANCELLED STATE */}
      {checkoutStep === "cancelled" && (
        <div className="text-center py-8 space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-2xl font-bold text-brand-forest">
            Donation Cancelled
          </h3>
          <p className="text-sm text-brand-charcoal-muted max-w-md mx-auto">
            The Paystack checkout window was closed before completion. No
            payment has been deducted.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-forest text-white hover:bg-brand-forest-light text-sm font-semibold transition-colors"
          >
            <RefreshCw className="w-4 h-4" /> Return to Donation Form
          </button>
        </div>
      )}

      {/* SELECTION OR CHECKOUT STEP */}
      {(checkoutStep === "select" || checkoutStep === "checkout") && (
        <div className="space-y-8">
          {generalError && (
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3 text-red-800 text-sm"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{generalError}</span>
            </div>
          )}

          {/* 1. Currency Selection */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label
                htmlFor="currencySelect"
                className="block text-sm font-bold text-brand-forest uppercase tracking-wider"
              >
                1. Select Currency
              </label>
              <span className="text-xs text-brand-charcoal-muted">
                Ghana &amp; International
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {siteConfig.donationCurrencies.map((currency) => {
                const enabled = configuredCurrencyCodes.includes(currency.code);
                const selected = selectedCurrency === currency.code;

                return (
                  <button
                    key={currency.code}
                    type="button"
                    disabled={!enabled}
                    title={
                      enabled
                        ? currency.label
                        : `${currency.label} is not available for online checkout. Please contact us for bank or mobile-money arrangements.`
                    }
                    onClick={() => {
                      if (!enabled) return;
                      setSelectedCurrency(currency.code);
                      setFieldErrors((current) => ({
                        ...current,
                        currency: undefined,
                      }));
                    }}
                    className={`py-2.5 px-2 rounded-lg border text-xs sm:text-sm font-semibold transition-all ${
                      selected && enabled
                        ? "bg-brand-forest text-white border-brand-forest shadow-sm ring-2 ring-brand-forest/20"
                        : enabled
                        ? "bg-white text-brand-charcoal border-brand-border hover:bg-brand-ivory"
                        : "bg-brand-ivory/50 text-brand-charcoal-muted/60 border-brand-border/60 cursor-not-allowed"
                    }`}
                  >
                    {currency.code} ({currency.symbol})
                  </button>
                );
              })}
            </div>

            {blockedCurrencies.length > 0 && (
              <p className="mt-2 text-[11px] text-brand-charcoal-muted leading-relaxed">
                Online card and mobile-money checkout is currently available in{" "}
                {configuredCurrencyCodes
                  .map((code) => getCurrencyConfig(code)?.label || code)
                  .join(", ")}{" "}
                only. To give in{" "}
                {blockedCurrencies.map((currency) => currency.code).join(", ")},
                please{" "}
                <Link
                  href="/contact"
                  className="text-brand-growth font-semibold underline hover:text-brand-growth-hover"
                >
                  contact us
                </Link>{" "}
                for bank transfer or mobile-money arrangements. Your gift is
                never converted to another currency without your consent.
              </p>
            )}

            {fieldErrors.currency && (
              <p className="mt-1.5 text-xs text-red-600 font-medium">
                {fieldErrors.currency}
              </p>
            )}
          </div>

          {/* 2. Amount Selection */}
          <div>
            <label className="block text-sm font-bold text-brand-forest uppercase tracking-wider mb-3">
              2. Select Donation Amount
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 mb-4">
              {siteConfig.defaultDonationAmounts.map((amt) => {
                const isSelected = !isCustom && selectedAmount === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleAmountSelect(amt)}
                    className={`min-w-0 py-3 px-2 rounded-xl border text-sm sm:text-base font-bold tabular-nums whitespace-nowrap transition-all ${
                      isSelected
                        ? "bg-brand-growth text-white border-brand-growth shadow-md scale-[1.02]"
                        : "bg-white text-brand-forest border-brand-border hover:bg-brand-ivory"
                    }`}
                  >
                    {formatCurrency(amt, selectedCurrency)}
                  </button>
                );
              })}
            </div>

            {/* Custom Amount Field */}
            <div className="relative">
              <div className="relative rounded-xl border border-brand-border focus-within:ring-2 focus-within:ring-brand-growth focus-within:border-brand-growth bg-white">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-brand-charcoal-muted font-bold text-sm">
                  {getCurrencyConfig(selectedCurrency)?.symbol || selectedCurrency}
                </span>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  step="any"
                  value={customAmount}
                  onChange={handleCustomChange}
                  placeholder="Or enter custom amount"
                  className="w-full pl-16 pr-4 py-3 rounded-xl text-sm font-medium text-brand-charcoal focus:outline-none"
                />
              </div>
              {fieldErrors.amount && (
                <p className="mt-1.5 text-xs text-red-600 font-medium">
                  {fieldErrors.amount}
                </p>
              )}
            </div>
          </div>

          {/* Impact Statement Box */}
          <div className="p-4 bg-brand-growth-soft/50 rounded-xl border border-brand-growth/20 text-xs text-brand-forest space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-brand-growth" />
              100% Faithful Stewardship
            </p>
            <p className="leading-relaxed text-brand-charcoal-muted">
              Donations directly fund school supplies for children, food and
              care packages for Happy Home Orphanage, hospital discharge relief,
              and community outreach.
            </p>
          </div>

          {/* 3. Donor Details */}
          <div>
            <label className="block text-sm font-bold text-brand-forest uppercase tracking-wider mb-3">
              3. Your Details
            </label>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="donor-email"
                  className="block text-xs font-semibold text-brand-forest mb-1.5"
                >
                  Email Address <span className="text-red-600">*</span>
                </label>
                <input
                  id="donor-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setFieldErrors((current) => ({
                      ...current,
                      email: undefined,
                    }));
                  }}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
                />
                {fieldErrors.email ? (
                  <p className="mt-1.5 text-xs text-red-600 font-medium">
                    {fieldErrors.email}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-brand-charcoal-muted">
                    Paystack uses this address for your payment receipt.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="donor-name"
                    className="block text-xs font-semibold text-brand-forest mb-1.5"
                  >
                    Full Name <span className="font-normal text-brand-charcoal-muted">(optional)</span>
                  </label>
                  <input
                    id="donor-name"
                    type="text"
                    autoComplete="name"
                    value={donorName}
                    onChange={(event) => setDonorName(event.target.value)}
                    placeholder="Your name"
                    className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="donor-phone"
                    className="block text-xs font-semibold text-brand-forest mb-1.5"
                  >
                    Phone <span className="font-normal text-brand-charcoal-muted">(optional)</span>
                  </label>
                  <input
                    id="donor-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+233 or +1..."
                    className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="donor-message"
                  className="block text-xs font-semibold text-brand-forest mb-1.5"
                >
                  Message or Prayer Request{" "}
                  <span className="font-normal text-brand-charcoal-muted">(optional)</span>
                </label>
                <textarea
                  id="donor-message"
                  rows={3}
                  maxLength={1000}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Share a note with our team"
                  className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white resize-y"
                />
              </div>
            </div>
          </div>

          {/* Checkout Action */}
          {checkoutStep === "select" ? (
            <button
              type="button"
              onClick={handleProceedToPayment}
              className="w-full py-3.5 px-4 sm:px-6 rounded-xl bg-brand-growth hover:bg-brand-growth-hover text-white font-bold text-sm sm:text-base text-center shadow-soft hover:shadow transition-all duration-200 flex items-center justify-center gap-2"
            >
              <Heart className="w-5 h-5 fill-current" />
              Proceed with {formatCurrency(effectiveAmount, selectedCurrency)}
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <div className="space-y-4 pt-2 border-t border-brand-border">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-brand-charcoal-muted">
                    Donation Amount:
                  </p>
                  <p className="text-xl sm:text-2xl font-serif font-bold text-brand-forest break-words">
                    {formatCurrency(effectiveAmount, selectedCurrency)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutStep("select")}
                  className="text-xs font-semibold text-brand-growth hover:underline"
                >
                  Change Amount
                </button>
              </div>

              <PaystackCheckout
                amount={effectiveAmount}
                currency={selectedCurrency}
                email={email.trim()}
                name={donorName.trim() || undefined}
                phone={phone.trim() || undefined}
                message={message.trim() || undefined}
                onSuccess={handleSuccess}
                onError={(error) => setGeneralError(error)}
                onCancel={handleCancel}
              />
            </div>
          )}

          {/* In-Kind Items Donation Banner */}
          <div className="pt-6 border-t border-brand-border flex items-start gap-3 text-xs text-brand-charcoal-muted">
            <Package className="w-5 h-5 text-brand-growth shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-brand-forest">
                Prefer to Donate School Supplies or Physical Items?
              </p>
              <p className="mt-0.5 leading-relaxed">
                We accept books, school uniforms, bags, footwear, exercise
                books, and stationery.{" "}
                <Link
                  href="/get-involved"
                  className="text-brand-growth font-semibold underline hover:text-brand-growth-hover"
                >
                  Learn how to donate items here &rarr;
                </Link>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
