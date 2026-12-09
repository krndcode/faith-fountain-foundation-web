"use client";

import { createAuthClient } from "@neon/auth/next";

/**
 * Browser client for Neon Auth.
 *
 * The Managed client takes no arguments: requests go through the same-origin
 * proxy mounted at `/api/auth/[...path]`, which keeps the session cookie on
 * this origin.
 */
export const authClient = createAuthClient();
