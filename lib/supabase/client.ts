import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser Supabase client — anon key only, RLS-protected.
 * Returns null when public env vars are not configured yet.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createBrowserClient(url, anonKey);
}
