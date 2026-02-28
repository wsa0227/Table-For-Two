import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { badRequest, serverError, unauthorized } from "@/lib/http";
import { isNonEmptyString } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { code?: string } | null;
  const code = body?.code?.trim();

  if (!isNonEmptyString(code)) {
    return badRequest("邀请码不能为空。");
  }

  const authClient = await createServerSupabaseClient();
  const { data: authData } = await authClient.auth.getUser();
  if (!authData.user) return unauthorized();

  const admin = createSupabaseAdminClient();
  const { data: invitation, error: invitationError } = await admin
    .from("space_invitations")
    .select("id,space_id,role,expires_at,consumed_at")
    .eq("code", code)
    .maybeSingle();

  if (invitationError || !invitation) {
    return badRequest("邀请码无效。");
  }

  if (invitation.consumed_at) {
    return badRequest("该邀请码已被使用。");
  }

  if (new Date(invitation.expires_at).getTime() < Date.now()) {
    return badRequest("该邀请码已过期。");
  }

  const { error: userUpsertError } = await admin.from("users").upsert({
    id: authData.user.id,
    email: authData.user.email ?? "unknown@example.com"
  });
  if (userUpsertError) return serverError(userUpsertError.message);

  const { error: upsertError } = await admin.from("space_members").upsert(
    {
      space_id: invitation.space_id,
      user_id: authData.user.id,
      role: invitation.role,
      status: "active",
      joined_at: new Date().toISOString()
    },
    { onConflict: "space_id,user_id" }
  );

  if (upsertError) return serverError(upsertError.message);

  const { error: consumeError } = await admin
    .from("space_invitations")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", invitation.id);

  if (consumeError) return serverError(consumeError.message);

  return NextResponse.json({ joined: true, spaceId: invitation.space_id });
}

