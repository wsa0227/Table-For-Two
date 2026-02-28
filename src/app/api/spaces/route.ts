import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { badRequest, serverError, unauthorized } from "@/lib/http";
import { isNonEmptyString } from "@/lib/validators";

export async function GET() {
  const authClient = await createServerSupabaseClient();
  const { data: authData, error: authError } = await authClient.auth.getUser();
  if (authError || !authData.user) return unauthorized();

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("space_members")
    .select("space_id, role, spaces(id,name,created_at)")
    .eq("user_id", authData.user.id)
    .eq("status", "active");

  if (error) return serverError(error.message);

  return NextResponse.json({ spaces: data ?? [] });
}

export async function POST(request: NextRequest) {
  const payload = (await request.json().catch(() => null)) as { name?: string } | null;
  if (!payload || !isNonEmptyString(payload.name)) {
    return badRequest("空间名称不能为空。");
  }

  const authClient = await createServerSupabaseClient();
  const { data: authData, error: authError } = await authClient.auth.getUser();
  if (authError || !authData.user) return unauthorized();

  const admin = createSupabaseAdminClient();

  // Defensive upsert for users created before DB trigger existed.
  const { error: userUpsertError } = await admin.from("users").upsert({
    id: authData.user.id,
    email: authData.user.email ?? "unknown@example.com"
  });
  if (userUpsertError) return serverError(userUpsertError.message);

  const { data: space, error: spaceError } = await admin
    .from("spaces")
    .insert({
      name: payload.name.trim(),
      owner_user_id: authData.user.id
    })
    .select("id,name,created_at")
    .single();

  if (spaceError || !space) {
    return serverError(spaceError?.message ?? "创建空间失败。");
  }

  const { error: memberError } = await admin.from("space_members").insert({
    space_id: space.id,
    user_id: authData.user.id,
    role: "owner",
    status: "active",
    joined_at: new Date().toISOString()
  });

  if (memberError) {
    return serverError(memberError.message);
  }

  return NextResponse.json({ space }, { status: 201 });
}
