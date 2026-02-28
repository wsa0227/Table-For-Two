import { redirect } from "next/navigation";
import { SiteShell } from "@/components/site-shell";
import { requireUser } from "@/lib/auth";
import { getUserSpaces, resolveSpaceId } from "@/lib/spaces";
import { RecipeForm } from "@/components/recipe/recipe-form";

type PageProps = {
  searchParams: Promise<{ space?: string }>;
};

export default async function NewRecipePage({ searchParams }: PageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const spaces = await getUserSpaces(user.id);
  const spaceId = resolveSpaceId(spaces, params.space);

  if (!spaceId) {
    redirect("/recipes");
  }

  return (
    <SiteShell>
      <section className="paper-card space-y-5 p-6">
        <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">菜谱</p>
        <h1 className="font-[var(--font-title)] text-4xl">创建菜谱</h1>
        <RecipeForm mode="create" spaceId={spaceId} />
      </section>
    </SiteShell>
  );
}
