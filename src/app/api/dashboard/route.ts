import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, serverError, unauthorized } from "@/lib/http";

export async function GET(request: NextRequest) {
  const spaceId = request.nextUrl.searchParams.get("spaceId");
  if (!spaceId) return badRequest("spaceId is required.");

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: member, error: memberError } = await supabase
    .from("space_members")
    .select("status")
    .eq("space_id", spaceId)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (memberError || !member || member.status !== "active") {
    return forbidden();
  }

  const [ordersResult, recipesResult, ledgerResult] = await Promise.all([
    supabase
      .from("orders")
      .select("id,status,created_at,expected_date,recipe_id")
      .eq("space_id", spaceId)
      .in("status", ["requested", "accepted", "cooked"])
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("recipes")
      .select("id,title,cover_image_url,updated_at")
      .eq("space_id", spaceId)
      .order("updated_at", { ascending: false })
      .limit(8),
    supabase
      .from("reward_ledger")
      .select("id,order_id,kiss_count,hug_count,redeemed_at")
      .eq("space_id", spaceId)
      .order("redeemed_at", { ascending: false })
      .limit(8)
  ]);

  if (ordersResult.error) return serverError(ordersResult.error.message);
  if (recipesResult.error) return serverError(recipesResult.error.message);
  if (ledgerResult.error) return serverError(ledgerResult.error.message);

  return NextResponse.json({
    pendingOrders: ordersResult.data ?? [],
    recentRecipes: recipesResult.data ?? [],
    recentLedger: ledgerResult.data ?? []
  });
}

