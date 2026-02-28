import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, notFound, serverError, unauthorized } from "@/lib/http";

const transitions: Record<string, string> = {
  requested: "accepted",
  accepted: "cooked"
};

type Params = {
  params: Promise<{ id: string }>;
};

type UpdateStatusInput = {
  nextStatus: "accepted" | "cooked";
};

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const payload = (await request.json().catch(() => null)) as UpdateStatusInput | null;
  if (!payload?.nextStatus) return badRequest("nextStatus 不能为空。");

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id,space_id,status,accepted_by")
    .eq("id", id)
    .maybeSingle();

  if (orderError) return serverError(orderError.message);
  if (!order) return notFound("订单不存在。");

  const { data: membership, error: membershipError } = await supabase
    .from("space_members")
    .select("role,status")
    .eq("space_id", order.space_id)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (membershipError || !membership || membership.status !== "active") {
    return forbidden();
  }

  const allowed = transitions[order.status];
  if (!allowed || allowed !== payload.nextStatus) {
    return badRequest(`非法状态流转：${order.status} -> ${payload.nextStatus}。`);
  }

  const patch: Record<string, unknown> = {
    status: payload.nextStatus,
    updated_at: new Date().toISOString()
  };

  if (payload.nextStatus === "accepted") {
    patch.accepted_by = authData.user.id;
  }

  const { data: updated, error: updateError } = await supabase
    .from("orders")
    .update(patch)
    .eq("id", id)
    .select("id,status,accepted_by,updated_at")
    .single();

  if (updateError || !updated) {
    return serverError(updateError?.message ?? "更新订单失败。");
  }

  return NextResponse.json({ order: updated });
}
