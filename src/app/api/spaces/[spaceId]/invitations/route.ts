import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { badRequest, forbidden, serverError, unauthorized } from "@/lib/http";

type Params = {
  params: Promise<{ spaceId: string }>;
};

export async function POST(request: NextRequest, { params }: Params) {
  const { spaceId } = await params;
  const body = (await request.json().catch(() => null)) as
    | { role?: "admin" | "member"; expiresInDays?: number }
    | null;

  const role = body?.role ?? "member";
  const expiresInDays = body?.expiresInDays ?? 7;

  if (!["admin", "member"].includes(role)) {
    return badRequest("角色无效。");
  }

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
  if (!["owner", "admin"].includes(actor.role)) return forbidden();

  const code = crypto.randomBytes(12).toString("hex");
  const expiresAt = new Date(Date.now() + expiresInDays * 86400000).toISOString();

  const { data, error } = await admin
    .from("space_invitations")
    .insert({
      space_id: spaceId,
      role,
      code,
      invited_by: authData.user.id,
      expires_at: expiresAt
    })
    .select("id,code,role,expires_at")
    .single();

  if (error || !data) {
    return serverError(error?.message ?? "生成邀请失败。");
  }

  return NextResponse.json(
    {
      invitation: data,
      joinUrl: `${request.nextUrl.origin}/settings?invite=${data.code}`
    },
    { status: 201 }
  );
}

