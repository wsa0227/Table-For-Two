import { NextRequest, NextResponse } from "next/server";
import { badRequest, forbidden, notFound, serverError, unauthorized } from "@/lib/http";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

type Params = {
  params: Promise<{ spaceId: string; memberUserId: string }>;
};

async function loadActorAndTarget(spaceId: string, memberUserId: string, actorUserId: string) {
  const admin = createSupabaseAdminClient();
  const [actorResult, targetResult] = await Promise.all([
    admin
      .from("space_members")
      .select("user_id,role,status")
      .eq("space_id", spaceId)
      .eq("user_id", actorUserId)
      .maybeSingle(),
    admin
      .from("space_members")
      .select("user_id,role,status")
      .eq("space_id", spaceId)
      .eq("user_id", memberUserId)
      .maybeSingle()
  ]);

  return { admin, actorResult, targetResult };
}

function canManage(actorRole: string, targetRole: string) {
  if (targetRole === "owner") return false;
  if (actorRole === "owner") return true;
  if (actorRole === "admin" && targetRole === "member") return true;
  return false;
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { spaceId, memberUserId } = await params;
  const body = (await request.json().catch(() => null)) as { role?: "admin" | "member" } | null;
  const role = body?.role;
  if (!role || !["admin", "member"].includes(role)) {
    return badRequest("角色必须是 admin 或 member。");
  }

  const authClient = await createServerSupabaseClient();
  const { data: authData } = await authClient.auth.getUser();
  if (!authData.user) return unauthorized();
  if (authData.user.id === memberUserId) {
    return badRequest("不能修改你自己的角色。");
  }

  const { admin, actorResult, targetResult } = await loadActorAndTarget(
    spaceId,
    memberUserId,
    authData.user.id
  );
  const actor = actorResult.data;
  const target = targetResult.data;
  if (actorResult.error || !actor || actor.status !== "active") return forbidden();
  if (targetResult.error) return serverError(targetResult.error.message);
  if (!target) return notFound("成员不存在。");
  if (!canManage(actor.role, target.role)) return forbidden();

  const { error } = await admin
    .from("space_members")
    .update({ role })
    .eq("space_id", spaceId)
    .eq("user_id", memberUserId);
  if (error) return serverError(error.message);

  return NextResponse.json({ updated: true });
}

export async function DELETE(_: NextRequest, { params }: Params) {
  const { spaceId, memberUserId } = await params;
  const authClient = await createServerSupabaseClient();
  const { data: authData } = await authClient.auth.getUser();
  if (!authData.user) return unauthorized();
  if (authData.user.id === memberUserId) {
    return badRequest("不能移除你自己。");
  }

  const { admin, actorResult, targetResult } = await loadActorAndTarget(
    spaceId,
    memberUserId,
    authData.user.id
  );
  const actor = actorResult.data;
  const target = targetResult.data;
  if (actorResult.error || !actor || actor.status !== "active") return forbidden();
  if (targetResult.error) return serverError(targetResult.error.message);
  if (!target) return notFound("成员不存在。");
  if (!canManage(actor.role, target.role)) return forbidden();

  const { error } = await admin
    .from("space_members")
    .delete()
    .eq("space_id", spaceId)
    .eq("user_id", memberUserId);
  if (error) return serverError(error.message);

  return NextResponse.json({ removed: true });
}

