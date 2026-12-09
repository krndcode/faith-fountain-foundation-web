import { getSql, isDatabaseConfigured } from "@/lib/db";

/**
 * Emails allowed to administer the foundation.
 *
 * `ADMIN_EMAILS` (and the legacy `INITIAL_ADMIN_EMAIL`) provide a bootstrap
 * allowlist that works even before the database is reachable. The
 * `admin_users` table lets the allowlist live in Postgres.
 */
export function getAdminEmailAllowlist(): string[] {
  return [
    process.env.ADMIN_EMAILS,
    process.env.INITIAL_ADMIN_EMAIL,
    process.env.SUPER_ADMIN_EMAIL,
  ]
    .filter(Boolean)
    .join(",")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isSuperAdminEmail(
  email: string | null | undefined
): boolean {
  const normalized = email?.trim().toLowerCase();
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();

  return Boolean(normalized && superAdminEmail && normalized === superAdminEmail);
}

export async function isAdminEmail(
  email: string | null | undefined
): Promise<boolean> {
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return false;

  if (getAdminEmailAllowlist().includes(normalized)) {
    return true;
  }

  if (!isDatabaseConfigured()) {
    return false;
  }

  try {
    const sql = getSql();
    const rows = await sql`
      select 1
      from admin_users
      where lower(email) = ${normalized}
      limit 1
    `;

    return rows.length > 0;
  } catch (error) {
    console.error("Could not check the administrator allowlist:", error);
    return false;
  }
}
