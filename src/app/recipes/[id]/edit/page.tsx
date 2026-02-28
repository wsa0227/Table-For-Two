import { notFound } from "next/navigation";
import { SiteShell } from "@/components/site-shell";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { RecipeForm } from "@/components/recipe/recipe-form";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditRecipePage({ params }: PageProps) {
  const user = await requireUser();
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const { data: recipe } = await supabase
    .from("recipes")
    .select("id,space_id,title,description,duration_minutes,difficulty,tags")
    .eq("id", id)
    .maybeSingle();

  if (!recipe) notFound();

  const { data: member } = await supabase
    .from("space_members")
    .select("status")
    .eq("space_id", recipe.space_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member || member.status !== "active") notFound();

  const { data: steps } = await supabase
    .from("recipe_steps")
    .select("step_no,title,instruction,image_url")
    .eq("recipe_id", id)
    .order("step_no", { ascending: true });

  return (
    <SiteShell>
      <section className="paper-card space-y-5 p-6">
        <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">菜谱</p>
        <h1 className="font-[var(--font-title)] text-4xl">编辑菜谱</h1>
        <RecipeForm
          mode="edit"
          recipeId={recipe.id}
          spaceId={recipe.space_id}
          initial={{
            title: recipe.title,
            description: recipe.description ?? "",
            durationMinutes: recipe.duration_minutes ?? 25,
            difficulty: (recipe.difficulty as "easy" | "medium" | "hard") ?? "easy",
            tags: recipe.tags ?? [],
            steps:
              steps?.map((step) => ({
                stepNo: step.step_no,
                title: step.title ?? "",
                instruction: step.instruction,
                imageUrl: step.image_url ?? ""
              })) ?? []
          }}
        />
      </section>
    </SiteShell>
  );
}
