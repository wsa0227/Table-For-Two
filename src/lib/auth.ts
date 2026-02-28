import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type AppUser = {
  id: string;
  email: string | undefined;
};

export async function getCurrentUser(): Promise<AppUser | null> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  return {
    id: data.user.id,
    email: data.user.email
  };
}

export async function requireUser(): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function getMembershipRole(spaceId: string, userId: string) {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("space_members")
    .select("role,status")
    .eq("space_id", spaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data || data.status !== "active") {
    return null;
  }

  return data.role as "owner" | "admin" | "member";
}

