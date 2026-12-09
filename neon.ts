import { defineConfig } from "@neon/config/v1";

/**
 * Neon infrastructure-as-code for Faith Fountain Foundation.
 *
 * Declares the backend services every branch of this project should have:
 * - Auth (Managed Better Auth) for the administrator sign-in.
 * - A public-read object storage bucket for story images.
 *
 * Apply with `neon deploy`. The command also pulls the branch's connection
 * string and S3 credentials into `.env.local`.
 */
export default defineConfig({
  auth: true,
  buckets: {
    "faith-fountain-media": { access: "public_read" },
  },
});
