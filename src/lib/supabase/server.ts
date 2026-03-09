import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./types";

/**
 * Server-side Supabase client (anon key, cookie-based auth).
 * Use this in:
 *   - React Server Components
 *   - Route Handlers (GET/POST) that need the current user's session
 *   - Server Actions
 *
 * This client respects RLS — the user can only access their own rows.
 */
export function createSupabaseServerClient() {
  const cookieStore = cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // setAll is called from a Server Component — cookies can only be
            // set from Route Handlers or Server Actions, so we ignore the error.
          }
        },
      },
    }
  );
}

/**
 * Server-side Supabase admin client (service role key, no cookie auth).
 * Use this ONLY in:
 *   - Stripe webhook handler (must bypass RLS to update any user's coins)
 *   - Admin-only server operations that legitimately need to bypass RLS
 *
 * ⚠️  NEVER export or call this from client-side code.
 * ⚠️  NEVER use this for ordinary user-facing operations — use createSupabaseServerClient instead.
 */
export function createSupabaseAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not set. This is a server-only variable."
    );
  }

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey,
    {
      cookies: {
        getAll() {
          return [];
        },
        setAll() {
          // No cookies needed for admin client
        },
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
