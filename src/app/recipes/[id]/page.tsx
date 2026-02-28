import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components/site-shell";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CoverActions } from "@/components/recipe/cover-actions";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function RecipeDetailPage({ params }: PageProps) {
  const user = await requireUser();
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const { data: recipe } = await supabase
    .from("recipes")
    .select(
      "id,space_id,title,description,duration_minutes,difficulty,tags,cover_image_url,updated_at"
    )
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
    .select("id,step_no,title,instruction,image_url")
    .eq("recipe_id", recipe.id)
    .order("step_no", { ascending: true });

  function difficultyLabel(level: string | null) {
    if (level === "easy") return "简单";
    if (level === "medium") return "中等";
    if (level === "hard") return "困难";
    return "简单";
  }

  return (
    <SiteShell>
      <section className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
        <article className="paper-card space-y-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">菜谱详情</p>
              <h1 className="font-[var(--font-title)] text-4xl">{recipe.title}</h1>
            </div>
            <Link
              href={`/recipes/${recipe.id}/edit`}
              className="stamp-button rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
            >
              编辑
            </Link>
          </div>

          {recipe.cover_image_url ? (
            <div className="relative h-64 overflow-hidden rounded-2xl border border-black/10">
              <Image src={recipe.cover_image_url} alt={recipe.title} fill className="object-cover" />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-black/20 bg-white/70 p-8 text-sm text-brand-text/70">
              还没有封面图。
            </div>
          )}

          <p className="text-sm text-brand-text/80">{recipe.description || "还没有简介。"}</p>

          <div className="flex flex-wrap gap-2 text-xs text-brand-text/70">
            <span className="rounded-full bg-black/5 px-2.5 py-1">{recipe.duration_minutes ?? 0} 分钟</span>
            <span className="rounded-full bg-black/5 px-2.5 py-1">{difficultyLabel(recipe.difficulty)}</span>
            {(recipe.tags ?? []).map((tag: string) => (
              <span key={tag} className="rounded-full bg-black/5 px-2.5 py-1">
                #{tag}
              </span>
            ))}
          </div>

          <section className="space-y-3">
            <h2 className="font-[var(--font-title)] text-3xl">步骤教程</h2>
            {(steps ?? []).map((step) => (
              <article key={step.id} className="rounded-2xl border border-black/10 bg-white/80 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-brand-text/60">
                  第 {step.step_no} 步
                </p>
                {step.title ? (
                  <h3 className="mt-1 font-[var(--font-title)] text-2xl">{step.title}</h3>
                ) : null}
                <p className="mt-2 text-sm text-brand-text/90">{step.instruction}</p>
                {step.image_url ? (
                  <a
                    href={step.image_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs text-brand-primary underline-offset-2 hover:underline"
                  >
                    查看步骤图片
                  </a>
                ) : null}
              </article>
            ))}
          </section>
        </article>

        <aside className="space-y-4">
          <CoverActions recipeId={recipe.id} />
          <div className="paper-card p-4 text-sm text-brand-text/80">
            提示：步骤图当前用 URL 方式录入，后续可再接入步骤图文件上传。
          </div>
        </aside>
      </section>
    </SiteShell>
  );
}
