import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, forbidden, notFound, serverError, unauthorized } from "@/lib/http";

type Params = {
  params: Promise<{ id: string }>;
};

type UpdateRecipeInput = {
  title?: string;
  description?: string;
  durationMinutes?: number;
  difficulty?: "easy" | "medium" | "hard";
  tags?: string[];
  steps?: Array<{ stepNo: number; title?: string; instruction: string; imageUrl?: string }>;
};

async function ensureMember(recipeId: string, userId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .select("id,space_id")
    .eq("id", recipeId)
    .maybeSingle();

  if (recipeError || !recipe) return { recipe: null, allowed: false, missing: true };

  const { data: membership, error: membershipError } = await supabase
    .from("space_members")
    .select("status")
    .eq("space_id", recipe.space_id)
    .eq("user_id", userId)
    .maybeSingle();

  if (membershipError || !membership || membership.status !== "active") {
    return { recipe: null, allowed: false, missing: false };
  }

  return { recipe, allowed: true, missing: false };
}

export async function GET(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const check = await ensureMember(id, authData.user.id);
  if (check.missing) return notFound("Recipe not found.");
  if (!check.allowed) return forbidden();

  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .select(
      "id,space_id,title,description,duration_minutes,difficulty,tags,cover_image_url,cover_image_source,updated_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (recipeError) return serverError(recipeError.message);
  if (!recipe) return notFound("Recipe not found.");

  const { data: steps, error: stepError } = await supabase
    .from("recipe_steps")
    .select("id,step_no,title,instruction,image_url")
    .eq("recipe_id", id)
    .order("step_no", { ascending: true });

  if (stepError) return serverError(stepError.message);

  return NextResponse.json({ recipe: { ...recipe, steps: steps ?? [] } });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const payload = (await request.json().catch(() => null)) as UpdateRecipeInput | null;
  if (!payload) return badRequest("Invalid payload.");

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const check = await ensureMember(id, authData.user.id);
  if (check.missing) return notFound("Recipe not found.");
  if (!check.allowed || !check.recipe) return forbidden();

  const updatePatch: Record<string, unknown> = {
    updated_by: authData.user.id,
    updated_at: new Date().toISOString()
  };

  if (typeof payload.title === "string" && payload.title.trim()) {
    updatePatch.title = payload.title.trim();
  }
  if (typeof payload.description === "string") {
    updatePatch.description = payload.description.trim() || null;
  }
  if (typeof payload.durationMinutes === "number") {
    updatePatch.duration_minutes = payload.durationMinutes;
  }
  if (typeof payload.difficulty === "string") {
    updatePatch.difficulty = payload.difficulty;
  }
  if (Array.isArray(payload.tags)) {
    updatePatch.tags = payload.tags;
  }

  const { error: updateError } = await supabase.from("recipes").update(updatePatch).eq("id", id);
  if (updateError) return serverError(updateError.message);

  if (Array.isArray(payload.steps)) {
    const { error: deleteError } = await supabase.from("recipe_steps").delete().eq("recipe_id", id);
    if (deleteError) return serverError(deleteError.message);

    const rows = payload.steps.map((step, index) => ({
      recipe_id: id,
      step_no: step.stepNo ?? index + 1,
      title: step.title?.trim() || null,
      instruction: step.instruction.trim(),
      image_url: step.imageUrl?.trim() || null
    }));

    if (rows.length > 0) {
      const { error: insertError } = await supabase.from("recipe_steps").insert(rows);
      if (insertError) return serverError(insertError.message);
    }
  }

  return NextResponse.json({ updated: true });
}

