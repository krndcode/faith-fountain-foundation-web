const PRODUCTION_HOST = "www.faithfountainfoundation.org";
const SITE_HOSTS = new Set(["faithfountainfoundation.org", PRODUCTION_HOST]);
const FALLBACK_URL = `https://${PRODUCTION_HOST}`;

/**
 * Canonical origin used by metadata, the sitemap and robots.txt.
 *
 * The public site is served from the `www` host (the apex domain 308-redirects
 * to it), so a configured apex URL is normalised to `www` to avoid emitting
 * canonical/sitemap URLs that point at a redirect. Other hosts, such as
 * localhost during development, are left untouched.
 */
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return FALLBACK_URL;

  try {
    const url = new URL(configured);
    if (SITE_HOSTS.has(url.hostname)) {
      url.hostname = PRODUCTION_HOST;
    }
    return url.origin;
  } catch {
    return configured.replace(/\/+$/, "");
  }
}
