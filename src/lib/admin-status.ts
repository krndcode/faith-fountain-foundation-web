export interface AdminStatus {
  paystackMode: "test" | "live";
  paystackConfigured: boolean;
  databaseConfigured: boolean;
  neonAuthConfigured: boolean;
  storageConfigured: boolean;
  environment: string;
  siteUrl: string;
}

/**
 * Fetch the live server-side integration status using the administrator's
 * Neon Auth session cookie.
 */
export async function fetchAdminStatus(): Promise<AdminStatus> {
  const response = await fetch("/api/admin/status", { cache: "no-store" });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data?.error || "Could not load integration status.");
  }

  return data as AdminStatus;
}
