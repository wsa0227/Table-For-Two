import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, serverError, unauthorized } from "@/lib/http";

export async function GET(request: NextRequest) {
  const spaceId = request.nextUrl.searchParams.get("spaceId");
  if (!spaceId) return badRequest("spaceId is required.");

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: membership, error: membershipError } = await supabase
    .from("space_members")
    .select("status")
    .eq("space_id", spaceId)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (membershipError || !membership || membership.status !== "active") {
    return forbidden();
  }

  const { data, error } = await supabase
    .from("reward_ledger")
    .select(
      "id,order_id,from_user_id,to_user_id,kiss_count,hug_count,redeemed_at,note,orders(id,recipe_id,status,recipes(id,title))"
    )
    .eq("space_id", spaceId)
    .order("redeemed_at", { ascending: false });

  if (error) return serverError(error.message);
  return NextResponse.json({ entries: data ?? [] });
}

