import { createClient } from "@supabase/supabase-js";

// Service-role client. BYPASSES Row Level Security — server code only, never import
// this into a Client Component. Used for board writes and moderation actions.
export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
