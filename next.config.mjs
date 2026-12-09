/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.storage.c-8.eu-central-1.aws.neon.tech",
      },
    ],
  },
};

export default nextConfig;
