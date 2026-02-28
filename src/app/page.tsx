import Link from "next/link";
import { SiteShell } from "@/components/site-shell";
import { getCurrentUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserSpaces } from "@/lib/spaces";

export default async function HomePage() {
  const user = await getCurrentUser();
  let spaceName = "";
  let pendingCount = 0;
  let recentRecipes: Array<{ id: string; title: string }> = [];
  let recentLedger: Array<{ id: string; kiss_count: number; hug_count: number }> = [];

  if (user) {
    const spaces = await getUserSpaces(user.id);
    const activeSpaceId = spaces[0]?.space_id;
    spaceName = spaces[0]?.spaces?.name ?? "";

    if (activeSpaceId) {
      const supabase = await createServerSupabaseClient();
      const [ordersResult, recipesResult, ledgerResult] = await Promise.all([
        supabase
          .from("orders")
          .select("id")
          .eq("space_id", activeSpaceId)
          .in("status", ["requested", "accepted", "cooked"]),
        supabase
          .from("recipes")
          .select("id,title")
          .eq("space_id", activeSpaceId)
          .order("updated_at", { ascending: false })
          .limit(3),
        supabase
          .from("reward_ledger")
          .select("id,kiss_count,hug_count")
          .eq("space_id", activeSpaceId)
          .order("redeemed_at", { ascending: false })
          .limit(3)
      ]);

      pendingCount = ordersResult.data?.length ?? 0;
      recentRecipes = recipesResult.data ?? [];
      recentLedger = ledgerResult.data ?? [];
    }
  }

  return (
    <SiteShell>
      <section className="grid gap-4 md:grid-cols-3">
        <article className="paper-card animate-floatIn space-y-4 p-5 md:col-span-2">
          <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">今日</p>
          <h1 className="font-[var(--font-title)] text-4xl leading-tight text-brand-text">
            你们的厨房小仪式，从这里开始。
          </h1>
          <p className="max-w-xl text-sm text-brand-text/80">
            录入菜谱、发起点菜、记录亲亲与抱抱。这里会显示你当前空间的实时数据。
          </p>
          {!user ? (
            <Link
              href="/login"
              className="stamp-button inline-flex rounded-full bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white"
            >
              立即登录开始
            </Link>
          ) : (
            <div className="space-y-1 text-sm text-brand-text/80">
              <p className="text-brand-accent">当前账号：{user.email}</p>
              {spaceName ? <p>当前空间：{spaceName}</p> : <p>先去设置页创建空间。</p>}
              {spaceName ? <p>待处理点菜：{pendingCount}</p> : null}
            </div>
          )}
        </article>

        <article className="paper-card animate-floatIn space-y-3 p-5 [animation-delay:80ms]">
          <h2 className="font-[var(--font-title)] text-2xl">实时快照</h2>
          {!user || !spaceName ? (
            <p className="text-sm text-brand-text/80">登录并创建空间后可查看实时统计。</p>
          ) : (
            <div className="space-y-3 text-sm text-brand-text/80">
              <div>
                <p className="font-semibold">最近菜谱</p>
                {recentRecipes.length === 0 ? (
                  <p>还没有菜谱。</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {recentRecipes.map((recipe) => (
                      <li key={recipe.id}>{recipe.title}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="font-semibold">最近兑现</p>
                {recentLedger.length === 0 ? (
                  <p>还没有兑现记录。</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {recentLedger.map((entry) => (
                      <li key={entry.id}>
                        {entry.kiss_count} 个亲亲 + {entry.hug_count} 个抱抱
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </article>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-4">
        {[
          { href: "/recipes", title: "菜谱", text: "录菜、改菜、维护教程步骤。" },
          { href: "/orders", title: "点菜", text: "管理点菜状态：已点、已接、已做、已兑现。" },
          { href: "/ledger", title: "账本", text: "查看亲亲抱抱兑现记录。" },
          { href: "/settings", title: "设置", text: "管理空间、邀请成员与角色。" }
        ].map((item, index) => (
          <Link
            className="paper-card animate-floatIn block space-y-2 p-5 transition hover:-translate-y-0.5"
            style={{ animationDelay: `${140 + index * 60}ms` }}
            key={item.href}
            href={item.href}
          >
            <h3 className="font-[var(--font-title)] text-2xl">{item.title}</h3>
            <p className="text-sm text-brand-text/80">{item.text}</p>
          </Link>
        ))}
      </section>
    </SiteShell>
  );
}
