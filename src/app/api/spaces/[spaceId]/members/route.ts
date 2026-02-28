import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { forbidden, serverError, unauthorized } from "@/lib/http";

type Params = {
  params: Promise<{ spaceId: string }>;
};

export async function GET(_: Request, { params }: Params) {
  const { spaceId } = await params;
  const authClient = await createServerSupabaseClient();
  const { data: authData } = await authClient.auth.getUser();
  if (!authData.user) return unauthorized();

  const admin = createSupabaseAdminClient();
  const { data: actor, error: actorError } = await admin
    .from("space_members")
    .select("role,status")
    .eq("space_id", spaceId)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (actorError || !actor || actor.status !== "active") return forbidden();

  const { data, error } = await admin
    .from("space_members")
    .select("user_id,role,status,joined_at,users(email,display_name)")
    .eq("space_id", spaceId)
    .order("joined_at", { ascending: true });

  if (error) return serverError(error.message);
  return NextResponse.json({ members: data ?? [] });
}

