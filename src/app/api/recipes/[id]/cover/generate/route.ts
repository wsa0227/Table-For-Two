import { NextRequest, NextResponse } from "next/server";
import { getDailyAiLimit, getOptionalEnv } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, notFound, serverError, unauthorized } from "@/lib/http";

type Params = {
  params: Promise<{ id: string }>;
};

type OpenAiImageResponse = {
  data?: Array<{ url?: string }>;
  error?: { message?: string };
};

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { prompt?: string } | null;
  const prompt = body?.prompt?.trim();

  if (!prompt) return badRequest("prompt 不能为空。");

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .select("id,space_id,title")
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

  const today = new Date().toISOString().slice(0, 10);
  const limit = getDailyAiLimit();

  const { data: usage, error: usageError } = await supabase
    .from("ai_image_usage_daily")
    .select("id,count")
    .eq("space_id", recipe.space_id)
    .eq("user_id", authData.user.id)
    .eq("usage_date", today)
    .maybeSingle();

  if (usageError) return serverError(usageError.message);
  if (usage && usage.count >= limit) {
    return NextResponse.json(
      { error: `今日 AI 封面额度已用完（${limit} 次）。` },
      { status: 429 }
    );
  }

  const openAiKey = getOptionalEnv("OPENAI_API_KEY");
  if (!openAiKey) {
    return serverError("缺少 OPENAI_API_KEY 配置。");
  }

  const model = getOptionalEnv("OPENAI_IMAGE_MODEL") ?? "gpt-image-1";
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openAiKey}`
    },
    body: JSON.stringify({
      model,
      prompt: `Warm scrapbook-style food photo for "${recipe.title}". ${prompt}`,
      size: "1024x1024"
    })
  });

  const imagePayload = (await response.json()) as OpenAiImageResponse;
  if (!response.ok) {
    return serverError(imagePayload.error?.message ?? "图片生成失败。");
  }

  const imageUrl = imagePayload.data?.[0]?.url;
  if (!imageUrl) {
    return serverError("AI 返回结果中没有图片链接。");
  }

  if (usage) {
    const { error: updateUsageError } = await supabase
      .from("ai_image_usage_daily")
      .update({ count: usage.count + 1 })
      .eq("id", usage.id);
    if (updateUsageError) return serverError(updateUsageError.message);
  } else {
    const { error: insertUsageError } = await supabase.from("ai_image_usage_daily").insert({
      space_id: recipe.space_id,
      user_id: authData.user.id,
      usage_date: today,
      count: 1
    });
    if (insertUsageError) return serverError(insertUsageError.message);
  }

  const { data: updatedRecipe, error: updateRecipeError } = await supabase
    .from("recipes")
    .update({
      cover_image_url: imageUrl,
      cover_image_source: "ai",
      updated_by: authData.user.id,
      updated_at: new Date().toISOString()
    })
    .eq("id", recipe.id)
    .select("id,cover_image_url,cover_image_source")
    .single();

  if (updateRecipeError || !updatedRecipe) {
    return serverError(updateRecipeError?.message ?? "保存 AI 封面失败。");
  }

  return NextResponse.json({ recipe: updatedRecipe });
}
