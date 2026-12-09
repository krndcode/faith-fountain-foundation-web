import { SiteSettings } from "@/types";

/**
 * Default site settings used when the `siteSettings/general` document has not
 * been created yet, or when Neon Postgres is unavailable.
 */
export const defaultSiteSettings: SiteSettings = {
  paypalMode: "sandbox",
  allowOnlineDonations: true,
  supportedCurrencies: ["CAD", "USD", "EUR", "GBP"],
  defaultCurrency: "CAD",
};
