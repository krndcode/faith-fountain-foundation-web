import { siteImages } from "@/config/site-images";

/**
 * Helpers for deciding whether a stored `featuredImage` value can safely be
 * rendered by `next/image`.
 *
 * Only two kinds of sources are supported:
 *  - Local assets in `public/` (for example `/images/hero.png`).
 *  - Files uploaded to Neon Object Storage (`*.storage.*.aws.neon.tech`).
 *
 * Anything else (for example a stock-photo *search page* URL) is rejected so
 * `next/image` can never be handed an unconfigured host or a non-image page.
 */

const IMAGE_FILE_PATTERN = /\.(?:avif|gif|jpe?g|png|webp)$/i;

function hasImageExtension(pathname: string): boolean {
  return IMAGE_FILE_PATTERN.test(pathname.split(/[?#]/)[0] ?? "");
}

function isLocalImagePath(value: string): boolean {
  // A single leading slash means "served from public/". Reject protocol-relative
  // URLs such as `//example.com/file.jpg`.
  return value.startsWith("/") && !value.startsWith("//") && hasImageExtension(value);
}

function isNeonStorageImageUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    url.protocol === "https:" &&
    host.endsWith(".neon.tech") &&
    host.includes("storage") &&
    hasImageExtension(url.pathname)
  );
}

/**
 * True when the value points at a supported image file rather than a web page.
 */
export function isSupportedStoryImage(
  value?: string | null
): value is string {
  const trimmed = value?.trim();
  if (!trimmed) return false;

  if (isLocalImagePath(trimmed)) return true;

  try {
    return isNeonStorageImageUrl(new URL(trimmed));
  } catch {
    return false;
  }
}

/**
 * Return a renderable image source, falling back to the news placeholder when
 * stored data is missing or invalid. This keeps public pages from crashing on
 * bad legacy data that was saved before validation existed.
 */
export function getStoryImageSrc(value?: string | null): string {
  return isSupportedStoryImage(value)
    ? value.trim()
    : siteImages.newsPlaceholder.src;
}
