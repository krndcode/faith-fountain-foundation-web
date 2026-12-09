import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/api/admin";
import { isAdminEmail, isSuperAdminEmail } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

/**
 * Lightweight session probe used by the admin client context. It never leaks
 * data: it only echoes the signed-in identity and whether that identity is on
 * the administrator allowlist.
 */
export async function GET() {
  const user = await getSessionUser();

  if (!user) {
    return NextResponse.json({
      user: null,
      isAdmin: false,
      isSuperAdmin: false,
    });
  }

  const isAdmin = await isAdminEmail(user.email);
  const isSuperAdmin = isAdmin && isSuperAdminEmail(user.email);

  return NextResponse.json({ user, isAdmin, isSuperAdmin });
}
