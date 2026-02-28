import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type UserSpace = {
  space_id: string;
  role: "owner" | "admin" | "member";
  spaces: {
    id: string;
    name: string;
  } | null;
};

export async function getUserSpaces(userId: string): Promise<UserSpace[]> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("space_members")
    .select("space_id,role,spaces(id,name)")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("joined_at", { ascending: true });

  return (data as UserSpace[] | null) ?? [];
}

export function resolveSpaceId(spaces: UserSpace[], inputSpaceId?: string) {
  if (inputSpaceId && spaces.some((space) => space.space_id === inputSpaceId)) {
    return inputSpaceId;
  }
  return spaces[0]?.space_id ?? null;
}

