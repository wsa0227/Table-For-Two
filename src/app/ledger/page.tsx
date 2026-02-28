import { SiteShell } from "@/components/site-shell";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserSpaces, resolveSpaceId } from "@/lib/spaces";
import { SpaceSwitcher } from "@/components/space/space-switcher";
import Link from "next/link";

type PageProps = {
  searchParams: Promise<{ space?: string }>;
};

export default async function LedgerPage({ searchParams }: PageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const spaces = await getUserSpaces(user.id);
  const activeSpaceId = resolveSpaceId(spaces, params.space);

  if (!activeSpaceId) {
    return (
      <SiteShell>
        <section className="paper-card space-y-4 p-6">
          <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">账本</p>
          <h1 className="font-[var(--font-title)] text-4xl">还没有空间</h1>
          <p className="text-sm text-brand-text/80">
            请先创建或加入空间，再记录亲亲抱抱兑现账本。
          </p>
          <Link
            href="/settings"
            className="stamp-button inline-flex rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
          >
            去设置页
          </Link>
        </section>
      </SiteShell>
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: ledger } = await supabase
    .from("reward_ledger")
    .select(
      "id,order_id,kiss_count,hug_count,redeemed_at,note,orders(id,recipes(id,title),status)"
    )
    .eq("space_id", activeSpaceId)
    .order("redeemed_at", { ascending: false });

  return (
    <SiteShell>
      <section className="space-y-4">
        <article className="paper-card space-y-3 p-6">
          <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">账本</p>
          <h1 className="font-[var(--font-title)] text-4xl">亲亲抱抱账本</h1>
          <p className="text-sm text-brand-text/80">
            每一次兑现，都会变成你们的小记忆。
          </p>
          <SpaceSwitcher spaces={spaces} activeSpaceId={activeSpaceId} basePath="/ledger" />
        </article>

        <article className="paper-card p-6">
          {(ledger ?? []).length === 0 ? (
            <p className="text-sm text-brand-text/80">
              还没有兑现记录。先去点菜页完成一次订单吧。
            </p>
          ) : (
            <div className="space-y-3">
              {(ledger ?? []).map((entry) => {
                const order = Array.isArray(entry.orders) ? entry.orders[0] : entry.orders;
                const recipe = order && Array.isArray(order.recipes) ? order.recipes[0] : order?.recipes;
                return (
                  <article key={entry.id} className="rounded-2xl border border-black/10 bg-white/80 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{recipe?.title ?? "未知菜谱"}</p>
                      <p className="text-xs text-brand-text/70">
                        {new Date(entry.redeemed_at).toLocaleString()}
                      </p>
                    </div>
                    <p className="mt-1 text-sm text-brand-text/80">
                      {entry.kiss_count} 个亲亲 + {entry.hug_count} 个抱抱
                    </p>
                    {entry.note ? <p className="mt-1 text-xs text-brand-text/70">{entry.note}</p> : null}
                  </article>
                );
              })}
            </div>
          )}
        </article>
      </section>
    </SiteShell>
  );
}
