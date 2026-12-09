import { NextRequest, NextResponse } from "next/server";
import { getSuperAdminUser } from "@/lib/api/admin";
import { getSql } from "@/lib/db";
import { getAdminEmailAllowlist } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ email: string }> };

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const admin = await getSuperAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Super administrator access required." },
      { status: 403 }
    );
  }

  const { email } = await context.params;
  const target = decodeURIComponent(email || "").trim().toLowerCase();
  if (!target) {
    return NextResponse.json({ error: "Email is required." }, { status: 400 });
  }

  // Never allow removing the currently signed-in admin (prevents lockout).
  if (target === admin.email.toLowerCase()) {
    return NextResponse.json({ error: "You cannot remove your own administrator access." }, { status: 400 });
  }

  // Do not pretend to remove env-configured allowlist entries (they are enforced at runtime).
  const envAllowlist = new Set(getAdminEmailAllowlist());
  if (envAllowlist.has(target)) {
    return NextResponse.json(
      { error: "This email is allowlisted by an environment variable (ADMIN_EMAILS/INITIAL_ADMIN_EMAIL). Remove it there to revoke access." },
      { status: 409 }
    );
  }

  const sql = getSql();
  const rows = await sql`
    delete from admin_users where lower(email) = ${target} returning email
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Administrator not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
