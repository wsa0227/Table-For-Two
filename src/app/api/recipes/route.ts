import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, serverError, unauthorized } from "@/lib/http";
import { isNonEmptyString } from "@/lib/validators";

type RecipeStepInput = {
  stepNo: number;
  title?: string;
  instruction: string;
  imageUrl?: string;
};

type CreateRecipeInput = {
  spaceId: string;
  title: string;
  description?: string;
  durationMinutes?: number;
  difficulty?: "easy" | "medium" | "hard";
  tags?: string[];
  steps: RecipeStepInput[];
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
    .from("recipes")
    .select("id,title,description,duration_minutes,difficulty,tags,cover_image_url,updated_at")
    .eq("space_id", spaceId)
    .order("updated_at", { ascending: false });

  if (error) return serverError(error.message);
  return NextResponse.json({ recipes: data ?? [] });
}

export async function POST(request: NextRequest) {
  const payload = (await request.json().catch(() => null)) as CreateRecipeInput | null;
  if (!payload) return badRequest("请求参数无效。");

  if (!isNonEmptyString(payload.spaceId) || !isNonEmptyString(payload.title)) {
    return badRequest("spaceId 和标题不能为空。");
  }

  if (!Array.isArray(payload.steps) || payload.steps.length === 0) {
    return badRequest("至少需要一个步骤。");
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: membership, error: membershipError } = await supabase
    .from("space_members")
    .select("role,status")
    .eq("space_id", payload.spaceId)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (membershipError || !membership || membership.status !== "active") {
    return forbidden();
  }

  const now = new Date().toISOString();
  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .insert({
      space_id: payload.spaceId,
      title: payload.title.trim(),
      description: payload.description?.trim() ?? null,
      duration_minutes: payload.durationMinutes ?? null,
      difficulty: payload.difficulty ?? "easy",
      tags: payload.tags ?? [],
      created_by: authData.user.id,
      updated_by: authData.user.id,
      created_at: now,
      updated_at: now
    })
    .select("id,space_id,title")
    .single();

  if (recipeError || !recipe) {
    return serverError(recipeError?.message ?? "创建菜谱失败。");
  }

  const stepRows = payload.steps.map((step, index) => ({
    recipe_id: recipe.id,
    step_no: step.stepNo ?? index + 1,
    title: step.title?.trim() || null,
    instruction: step.instruction.trim(),
    image_url: step.imageUrl || null
  }));

  const { error: stepError } = await supabase.from("recipe_steps").insert(stepRows);
  if (stepError) {
    return serverError(stepError.message);
  }

  return NextResponse.json({ recipe }, { status: 201 });
}
