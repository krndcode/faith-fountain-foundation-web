/**
 * Currency configuration shared by the public donation form, validation, and
 * the admin settings screen.
 *
 * Display order is intentional: GHS first because the foundation's Paystack
 * account is registered in Ghana, then the other currencies the foundation
 * would like to display.
 *
 * IMPORTANT: Paystack only charges currencies that are enabled for the
 * merchant account. A Ghana-registered account can charge GHS. Paystack's
 * official supported-currency table lists USD for Kenya and Nigeria only, and
 * does not list CAD, GBP, or EUR at all. Never enable a currency here unless
 * Paystack has confirmed it for the foundation's account.
 */

export interface DonationCurrency {
  code: string;
  symbol: string;
  label: string;
}

export const DONATION_CURRENCIES: DonationCurrency[] = [
  { code: "GHS", symbol: "GH₵", label: "Ghanaian Cedi (GHS)" },
  { code: "CAD", symbol: "CA$", label: "Canadian Dollar (CAD)" },
  { code: "USD", symbol: "$", label: "US Dollar (USD)" },
  { code: "GBP", symbol: "£", label: "British Pound (GBP)" },
  { code: "EUR", symbol: "€", label: "Euro (EUR)" },
];

export const DONATION_CURRENCY_CODES = DONATION_CURRENCIES.map(
  (currency) => currency.code
);

/**
 * Currencies the integration is allowed to charge.
 *
 * Defaults to GHS for the Ghana Paystack account. Set
 * NEXT_PUBLIC_PAYSTACK_CURRENCIES (for example "GHS,USD") only after Paystack
 * has approved those currencies for the account. The server re-validates every
 * transaction against this list, so a client can never force an unsupported
 * currency through.
 */
export function getOnlineCurrencyCodes(): string[] {
  const raw = process.env.NEXT_PUBLIC_PAYSTACK_CURRENCIES;
  const configured = (raw || "")
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter((code) => DONATION_CURRENCY_CODES.includes(code));

  return configured.length > 0 ? Array.from(new Set(configured)) : ["GHS"];
}

export function isOnlineCurrency(code: string): boolean {
  return getOnlineCurrencyCodes().includes(code.toUpperCase());
}

export function getCurrencyConfig(code: string): DonationCurrency | undefined {
  return DONATION_CURRENCIES.find(
    (currency) => currency.code === code.toUpperCase()
  );
}

export function getDefaultCurrency(): string {
  const requested = (process.env.NEXT_PUBLIC_DEFAULT_CURRENCY || "").toUpperCase();
  const online = getOnlineCurrencyCodes();
  return online.includes(requested) ? requested : online[0] || "GHS";
}
