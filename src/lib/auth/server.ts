import { createNeonAuth } from "@neon/auth/next/server";

/**
 * Neon Auth (Managed Better Auth) server instance.
 *
 * Created lazily so builds and tooling that import route modules do not fail
 * when the environment is not fully configured yet.
 */
let instance: ReturnType<typeof createNeonAuth> | null = null;

export function getAuth() {
  if (instance) return instance;

  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;

  if (!baseUrl || !secret) {
    throw new Error(
      "Neon Auth is not configured. Add NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (run `neon env pull` for the URL)."
    );
  }

  instance = createNeonAuth({
    baseUrl,
    cookies: { secret },
  });

  return instance;
}
