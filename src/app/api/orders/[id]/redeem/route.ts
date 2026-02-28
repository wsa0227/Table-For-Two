import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, notFound, serverError, unauthorized } from "@/lib/http";
import { isPositiveInt } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

type RedeemInput = {
  fromUserId?: string;
  toUserId?: string;
  kissCount?: number;
  hugCount?: number;
  note?: string;
};

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const payload = (await request.json().catch(() => null)) as RedeemInput | null;
  if (!payload) return badRequest("请求参数无效。");

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id,space_id,status")
    .eq("id", id)
    .maybeSingle();

  if (orderError) return serverError(orderError.message);
  if (!order) return notFound("订单不存在。");
  if (order.status !== "cooked") return badRequest("只有已做完的订单才能兑现。");

  const { data: membership, error: membershipError } = await supabase
    .from("space_members")
    .select("status")
    .eq("space_id", order.space_id)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (membershipError || !membership || membership.status !== "active") {
    return forbidden();
  }

  const { data: rewards, error: rewardError } = await supabase
    .from("order_rewards")
    .select("kiss_count,hug_count")
    .eq("order_id", order.id)
    .maybeSingle();

  if (rewardError) return serverError(rewardError.message);

  const kissCount = payload.kissCount ?? rewards?.kiss_count ?? 0;
  const hugCount = payload.hugCount ?? rewards?.hug_count ?? 0;
  if (!isPositiveInt(kissCount) || !isPositiveInt(hugCount)) {
    return badRequest("亲亲和抱抱数量必须是大于等于 0 的整数。");
  }

  const { error: ledgerError } = await supabase.from("reward_ledger").insert({
    space_id: order.space_id,
    order_id: order.id,
    from_user_id: payload.fromUserId ?? null,
    to_user_id: payload.toUserId ?? null,
    kiss_count: kissCount,
    hug_count: hugCount,
    note: payload.note?.trim() || null
  });

  if (ledgerError) return serverError(ledgerError.message);

  const { data: updated, error: updateError } = await supabase
    .from("orders")
    .update({ status: "redeemed", updated_at: new Date().toISOString() })
    .eq("id", order.id)
    .select("id,status,updated_at")
    .single();

  if (updateError || !updated) {
    return serverError(updateError?.message ?? "更新订单状态失败。");
  }

  return NextResponse.json({ order: updated });
}
