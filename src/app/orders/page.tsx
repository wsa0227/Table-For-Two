import { SiteShell } from "@/components/site-shell";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserSpaces, resolveSpaceId } from "@/lib/spaces";
import { SpaceSwitcher } from "@/components/space/space-switcher";
import { OrderBoard } from "@/components/orders/order-board";
import Link from "next/link";

type PageProps = {
  searchParams: Promise<{ space?: string }>;
};

export default async function OrdersPage({ searchParams }: PageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const spaces = await getUserSpaces(user.id);
  const activeSpaceId = resolveSpaceId(spaces, params.space);

  if (!activeSpaceId) {
    return (
      <SiteShell>
        <section className="paper-card space-y-4 p-6">
          <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">点菜</p>
          <h1 className="font-[var(--font-title)] text-4xl">还没有空间</h1>
          <p className="text-sm text-brand-text/80">
            请先创建或加入空间，然后你就可以发起点菜并跟踪状态。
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
  const [recipesResult, ordersResult] = await Promise.all([
    supabase.from("recipes").select("id,title").eq("space_id", activeSpaceId).order("title"),
    supabase
      .from("orders")
      .select(
        "id,status,note,expected_date,created_at,recipes(id,title),order_rewards(kiss_count,hug_count)"
      )
      .eq("space_id", activeSpaceId)
      .order("created_at", { ascending: false })
  ]);

  const recipes = recipesResult.data ?? [];
  const orders = (ordersResult.data ?? []) as Array<{
    id: string;
    status: "requested" | "accepted" | "cooked" | "redeemed";
    note: string | null;
    expected_date: string | null;
    created_at: string;
    recipes?: { id: string; title: string } | Array<{ id: string; title: string }> | null;
    order_rewards?:
      | { kiss_count: number; hug_count: number }
      | Array<{ kiss_count: number; hug_count: number }>
      | null;
  }>;

  return (
    <SiteShell>
      <section className="space-y-4">
        <article className="paper-card space-y-3 p-6">
          <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">点菜</p>
          <h1 className="font-[var(--font-title)] text-4xl">点菜中心</h1>
          <p className="text-sm text-brand-text/80">
            当前流程：已点菜 -> 已接单 -> 已做完 -> 已兑现。
          </p>
          <SpaceSwitcher spaces={spaces} activeSpaceId={activeSpaceId} basePath="/orders" />
        </article>
        <OrderBoard spaceId={activeSpaceId} recipes={recipes} initialOrders={orders} />
      </section>
    </SiteShell>
  );
}
