import { createClient } from "@supabase/supabase-js";
import { getEnv, getServiceRoleKey } from "@/lib/env";

export function createSupabaseAdminClient() {
  return createClient(getEnv("NEXT_PUBLIC_SUPABASE_URL"), getServiceRoleKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

