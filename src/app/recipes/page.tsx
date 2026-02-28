import { SiteShell } from "@/components/site-shell";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import Link from "next/link";
import { getUserSpaces, resolveSpaceId } from "@/lib/spaces";

type PageProps = {
  searchParams: Promise<{ space?: string }>;
};

export default async function RecipesPage({ searchParams }: PageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const spaces = await getUserSpaces(user.id);
  const spaceId = resolveSpaceId(spaces, params.space);

  return (
    <SiteShell>
      {!spaceId ? (
        <section className="paper-card space-y-4 p-6">
          <h1 className="font-[var(--font-title)] text-4xl">还没有空间</h1>
          <p className="text-sm text-brand-text/80">
            请先在设置页创建或加入空间，再回来录入菜谱。
          </p>
        </section>
      ) : (
        <RecipesForSpace spaceId={spaceId} />
      )}
    </SiteShell>
  );
}

async function RecipesForSpace({ spaceId }: { spaceId: string }) {
  function difficultyLabel(level: string | null) {
    if (level === "easy") return "简单";
    if (level === "medium") return "中等";
    if (level === "hard") return "困难";
    return "简单";
  }

  const supabase = await createServerSupabaseClient();
  const { data: recipes } = await supabase
    .from("recipes")
    .select("id,title,description,duration_minutes,difficulty,updated_at")
    .eq("space_id", spaceId)
    .order("updated_at", { ascending: false });

  return (
    <section className="space-y-4">
      <div className="paper-card flex items-center justify-between p-6">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">菜谱</p>
          <h1 className="font-[var(--font-title)] text-4xl">菜谱库</h1>
        </div>
        <Link
          href={`/recipes/new?space=${spaceId}`}
          className="stamp-button rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
        >
          新建菜谱
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(recipes ?? []).map((recipe) => (
          <Link key={recipe.id} href={`/recipes/${recipe.id}`} className="paper-card block p-5">
            <h2 className="font-[var(--font-title)] text-3xl">{recipe.title}</h2>
            <p className="mt-2 text-sm text-brand-text/80">
              {recipe.description || "还没有简介。"}
            </p>
            <div className="mt-3 flex gap-2 text-xs text-brand-text/70">
              <span>{recipe.duration_minutes ?? 0} 分钟</span>
              <span>-</span>
              <span>{difficultyLabel(recipe.difficulty)}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
