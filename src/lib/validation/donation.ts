import { z } from "zod";
import { getOnlineCurrencyCodes } from "@/config/currencies";

/**
 * Currencies the server is allowed to send to Paystack right now.
 *
 * This is derived from NEXT_PUBLIC_PAYSTACK_CURRENCIES and defaults to GHS.
 * A Ghana Paystack account cannot charge CAD, GBP, or EUR, and USD is only
 * available to Kenya/Nigeria accounts, so those currencies are blocked rather
 * than converted behind the donor's back.
 */
export function getAllowedCurrencyCodes(): string[] {
  return getOnlineCurrencyCodes();
}

export const initializeTransactionSchema = z.object({
  amount: z
    .number({ invalid_type_error: "Donation amount must be a number" })
    .finite("Donation amount must be a valid number")
    .positive("Donation amount must be greater than zero")
    .min(1, "Minimum donation amount is 1.00")
    .max(10000, "For donations exceeding 10,000, please contact us directly"),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((code) => getAllowedCurrencyCodes().includes(code), {
      message:
        "That currency is not available for online checkout. Please select Ghanaian Cedi (GHS) or contact us for other arrangements.",
    }),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required for your payment receipt")
    .max(254, "Email address is too long")
    .email("Please enter a valid email address"),
  name: z.string().trim().max(120, "Name is too long").optional().default(""),
  phone: z.string().trim().max(40, "Phone number is too long").optional().default(""),
  message: z
    .string()
    .trim()
    .max(1000, "Message must be 1000 characters or fewer")
    .optional()
    .default(""),
});

export const verifyTransactionSchema = z.object({
  reference: z
    .string()
    .trim()
    .min(6, "Invalid Paystack transaction reference")
    .max(120, "Invalid Paystack transaction reference")
    .regex(/^[A-Za-z0-9.=_-]+$/, "Invalid Paystack transaction reference"),
});

export type InitializeTransactionInput = z.infer<
  typeof initializeTransactionSchema
>;
export type VerifyTransactionInput = z.infer<typeof verifyTransactionSchema>;
