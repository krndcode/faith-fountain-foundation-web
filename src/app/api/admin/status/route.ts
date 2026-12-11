import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getPaystackMode, isPaystackConfigured } from "@/lib/paystack/server";

export const dynamic = "force-dynamic";

/**
 * Returns the live server-side integration status for the admin dashboard.
 * Requires a signed-in administrator.
 */
export async function GET() {
  const admin = await getAdminUser();

  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    paystackMode: getPaystackMode(),
    paystackConfigured: isPaystackConfigured(),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    neonAuthConfigured: Boolean(
      process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET
    ),
    storageConfigured: Boolean(
      process.env.AWS_ENDPOINT_URL_S3 &&
        process.env.AWS_ACCESS_KEY_ID &&
        process.env.AWS_SECRET_ACCESS_KEY
    ),
    environment: process.env.NODE_ENV || "development",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  });
}
