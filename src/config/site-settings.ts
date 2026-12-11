import { SiteSettings } from "@/types";

/**
 * Default site settings used when the `site_settings/general` row has not been
 * created yet, or when Neon Postgres is unavailable.
 *
 * GHS is the default because the foundation's Paystack account is registered
 * in Ghana. See src/config/currencies.ts before enabling another currency.
 */
export const defaultSiteSettings: SiteSettings = {
  allowOnlineDonations: true,
  supportedCurrencies: ["GHS"],
  defaultCurrency: "GHS",
};
