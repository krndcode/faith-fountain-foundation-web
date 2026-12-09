import { NextRequest, NextResponse } from "next/server";
import { getAdminUser, getSuperAdminUser } from "@/lib/api/admin";
import { getSql } from "@/lib/db";
import {
  getAdminEmailAllowlist,
  isSuperAdminEmail,
} from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

function normalizeEmail(value: unknown): string {
  return String(value || "").trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function GET() {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Administrator access required." }, { status: 401 });
  }

  const sql = getSql();
  const rows = await sql`
    select email, name, created_at
    from admin_users
    order by created_at asc, email asc
  `;

  const envAllowlist = new Set(getAdminEmailAllowlist());
  const users = rows.map((row: any) => ({
    email: String(row.email),
    name: row.name ? String(row.name) : "",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
    source: "database" as "database" | "environment",
    isSuperAdmin: isSuperAdminEmail(String(row.email)),
  }));

  // Include env-only allowlisted emails so admins can see the full effective allowlist.
  for (const email of Array.from(envAllowlist)) {
    if (!users.some((u) => u.email === email)) {
      users.push({
        email,
        name: "",
        createdAt: "",
        source: "environment" as "database" | "environment",
        isSuperAdmin: isSuperAdminEmail(email),
      });
    }
  }

  users.sort((a, b) => a.email.localeCompare(b.email));

  return NextResponse.json({ users, currentEmail: admin.email });
}

export async function POST(request: NextRequest) {
  const admin = await getSuperAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Super administrator access required." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const name = String(body?.name || "").trim();

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "A valid email address is required." }, { status: 400 });
  }

  const sql = getSql();
  await sql`
    insert into admin_users (email, name)
    values (${email}, ${name || null})
    on conflict (email) do update set name = coalesce(excluded.name, admin_users.name)
  `;

  return NextResponse.json({ success: true, email });
}

