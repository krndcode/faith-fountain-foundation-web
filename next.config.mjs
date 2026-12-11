/** @type {import('next').NextConfig} */

/**
 * Allow the Neon Object Storage bucket host that uploads are written to.
 * The endpoint differs per Neon project/region/compute, so derive it from
 * AWS_ENDPOINT_URL_S3 instead of hardcoding a single hostname.
 */
function neonStoragePattern() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  if (!endpoint) return null;

  try {
    const url = new URL(endpoint);
    return {
      protocol: url.protocol.replace(":", ""),
      hostname: url.hostname,
    };
  } catch {
    return null;
  }
}

const storagePattern = neonStoragePattern();

import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig = {
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Exact host from the configured current storage endpoint.
      ...(storagePattern ? [storagePattern] : []),
      // Fallbacks for other Neon storage regions/compute endpoints.
      { protocol: "https", hostname: "**.aws.neon.tech" },
    ],
  },
};

export default withBundleAnalyzer(nextConfig);
