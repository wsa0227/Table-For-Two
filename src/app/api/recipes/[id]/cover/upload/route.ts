import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, notFound, serverError, unauthorized } from "@/lib/http";

type Params = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { imageUrl?: string } | null;
  const imageUrl = body?.imageUrl?.trim();

  if (!imageUrl) return badRequest("imageUrl 不能为空。");

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .select("id,space_id")
    .eq("id", id)
    .maybeSingle();
  if (recipeError) return serverError(recipeError.message);
  if (!recipe) return notFound("菜谱不存在。");

  const { data: member, error: memberError } = await supabase
    .from("space_members")
    .select("status")
    .eq("space_id", recipe.space_id)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (memberError || !member || member.status !== "active") {
    return forbidden();
  }

  const { data, error } = await supabase
    .from("recipes")
    .update({
      cover_image_url: imageUrl,
      cover_image_source: "upload",
      updated_by: authData.user.id,
      updated_at: new Date().toISOString()
    })
    .eq("id", recipe.id)
    .select("id,cover_image_url,cover_image_source")
    .single();

  if (error || !data) return serverError(error?.message ?? "更新封面图失败。");

  return NextResponse.json({ recipe: data });
}
