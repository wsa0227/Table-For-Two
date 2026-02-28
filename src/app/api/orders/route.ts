import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, serverError, unauthorized } from "@/lib/http";
import { isNonEmptyString, isPositiveInt, toIsoDate } from "@/lib/validators";

type CreateOrderInput = {
  spaceId: string;
  recipeId: string;
  note?: string;
  expectedDate?: string;
  kissCount: number;
  hugCount: number;
};

export async function GET(request: NextRequest) {
  const spaceId = request.nextUrl.searchParams.get("spaceId");
  if (!spaceId) return badRequest("spaceId 不能为空。");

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
    .from("orders")
    .select(
      "id,space_id,recipe_id,requested_by,accepted_by,note,expected_date,status,created_at,updated_at,recipes(id,title),order_rewards(kiss_count,hug_count)"
    )
    .eq("space_id", spaceId)
    .order("created_at", { ascending: false });

  if (error) return serverError(error.message);

  return NextResponse.json({ orders: data ?? [] });
}

export async function POST(request: NextRequest) {
  const payload = (await request.json().catch(() => null)) as CreateOrderInput | null;
  if (!payload) return badRequest("请求参数无效。");

  if (!isNonEmptyString(payload.spaceId) || !isNonEmptyString(payload.recipeId)) {
    return badRequest("spaceId 和 recipeId 不能为空。");
  }

  if (!isPositiveInt(payload.kissCount) || !isPositiveInt(payload.hugCount)) {
    return badRequest("亲亲和抱抱数量必须是大于等于 0 的整数。");
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: membership, error: membershipError } = await supabase
    .from("space_members")
    .select("status")
    .eq("space_id", payload.spaceId)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (membershipError || !membership || membership.status !== "active") {
    return forbidden();
  }

  const expectedDate = payload.expectedDate ? toIsoDate(payload.expectedDate) : null;
  if (payload.expectedDate && !expectedDate) {
    return badRequest("期望日期格式无效。");
  }

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      space_id: payload.spaceId,
      recipe_id: payload.recipeId,
      requested_by: authData.user.id,
      note: payload.note?.trim() || null,
      expected_date: expectedDate,
      status: "requested"
    })
    .select("id,status,space_id,recipe_id,requested_by")
    .single();

  if (orderError || !order) {
    return serverError(orderError?.message ?? "创建订单失败。");
  }

  const { error: rewardError } = await supabase.from("order_rewards").insert({
    order_id: order.id,
    kiss_count: payload.kissCount,
    hug_count: payload.hugCount
  });

  if (rewardError) {
    return serverError(rewardError.message);
  }

  return NextResponse.json({ order }, { status: 201 });
}
