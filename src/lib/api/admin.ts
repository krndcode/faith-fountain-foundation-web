import { getAuth } from "@/lib/auth/server";
import { isAdminEmail, isSuperAdminEmail } from "@/lib/auth/admin";

export interface AdminSessionUser {
  id: string;
  email: string;
  name?: string;
}

/** Return the signed-in Neon Auth user, or null when signed out. */
export async function getSessionUser(): Promise<AdminSessionUser | null> {
  try {
    const { data, error } = await getAuth().getSession();

    if (error || !data?.user?.email) {
      return null;
    }

    return {
      id: data.user.id,
      email: data.user.email,
      name: data.user.name ?? undefined,
    };
  } catch (error) {
    console.error("Could not read the Neon Auth session:", error);
    return null;
  }
}

/**
 * Return the signed-in user only if their email is on the administrator
 * allowlist. Route handlers must call this before reading or mutating admin
 * data — page-level redirects are not an authorization boundary.
 */
export async function getAdminUser(): Promise<AdminSessionUser | null> {
  const user = await getSessionUser();
  if (!user) return null;

  return (await isAdminEmail(user.email)) ? user : null;
}

/** Return the signed-in user only when they have super-administrator access. */
export async function getSuperAdminUser(): Promise<AdminSessionUser | null> {
  const user = await getAdminUser();
  if (!user || !isSuperAdminEmail(user.email)) return null;

  return user;
}
