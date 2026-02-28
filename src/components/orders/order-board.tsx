"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type RecipeOption = {
  id: string;
  title: string;
};

type OrderItem = {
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
};

type OrderBoardProps = {
  spaceId: string;
  recipes: RecipeOption[];
  initialOrders: OrderItem[];
};

function normalizeRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  if (Array.isArray(value)) return value[0] ?? null;
  return value;
}

export function OrderBoard({ spaceId, recipes, initialOrders }: OrderBoardProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderItem[]>(initialOrders);
  const [recipeId, setRecipeId] = useState(recipes[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [kissCount, setKissCount] = useState(1);
  const [hugCount, setHugCount] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function refreshOrders() {
    const response = await fetch(`/api/orders?spaceId=${spaceId}`);
    const payload = (await response.json()) as { orders?: OrderItem[]; error?: string };
    if (!response.ok) {
      throw new Error(payload.error ?? "刷新订单失败。");
    }
    setOrders(payload.orders ?? []);
    router.refresh();
  }

  async function createOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipeId) return;

    setBusy("create");
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spaceId,
          recipeId,
          note,
          expectedDate: expectedDate || null,
          kissCount,
          hugCount
        })
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "创建订单失败。");
      }

      setNote("");
      setExpectedDate("");
      setKissCount(1);
      setHugCount(1);
      setSuccess("点菜请求已创建。");
      await refreshOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败。");
    } finally {
      setBusy(null);
    }
  }

  async function transitionOrder(orderId: string, nextStatus: "accepted" | "cooked") {
    setBusy(orderId);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus })
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "更新状态失败。");
      }
      setSuccess("订单状态已更新。");
      await refreshOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败。");
    } finally {
      setBusy(null);
    }
  }

  async function redeemOrder(orderId: string, kisses: number, hugs: number) {
    setBusy(orderId);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/orders/${orderId}/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kissCount: kisses, hugCount: hugs })
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "兑现失败。");
      }
      setSuccess("订单已兑现。");
      await refreshOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败。");
    } finally {
      setBusy(null);
    }
  }

  const grouped = useMemo(() => {
    return {
      requested: orders.filter((order) => order.status === "requested"),
      accepted: orders.filter((order) => order.status === "accepted"),
      cooked: orders.filter((order) => order.status === "cooked"),
      redeemed: orders.filter((order) => order.status === "redeemed")
    };
  }, [orders]);

  return (
    <section className="space-y-5">
      <form className="paper-card space-y-4 p-5" onSubmit={createOrder}>
        <h2 className="font-[var(--font-title)] text-3xl">发起点菜</h2>
        {recipes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-black/20 bg-white/70 p-3 text-sm text-brand-text/80">
            当前空间还没有菜谱，请先去菜谱页创建。
          </p>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium">菜谱</span>
            <select
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
              value={recipeId}
              onChange={(event) => setRecipeId(event.target.value)}
              required
            >
              {recipes.map((recipe) => (
                <option key={recipe.id} value={recipe.id}>
                  {recipe.title}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">期望日期</span>
            <input
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
              type="date"
              value={expectedDate}
              onChange={(event) => setExpectedDate(event.target.value)}
            />
          </label>
        </div>

        <label className="block space-y-1 text-sm">
          <span className="font-medium">备注</span>
          <input
            className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="例如：少辣一点"
          />
        </label>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium">亲亲数量</span>
            <input
              type="number"
              min={0}
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
              value={kissCount}
              onChange={(event) => setKissCount(Number(event.target.value) || 0)}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">抱抱数量</span>
            <input
              type="number"
              min={0}
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
              value={hugCount}
              onChange={(event) => setHugCount(Number(event.target.value) || 0)}
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={busy === "create" || recipes.length === 0}
          className="stamp-button rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
        >
          {busy === "create" ? "创建中..." : "发起点菜"}
        </button>
        {success ? <p className="text-sm text-brand-accent">{success}</p> : null}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </form>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {(
          [
            ["requested", grouped.requested, "已点菜"],
            ["accepted", grouped.accepted, "已接单"],
            ["cooked", grouped.cooked, "已做完"],
            ["redeemed", grouped.redeemed, "已兑现"]
          ] as const
        ).map(([key, items, title]) => (
          <section key={key} className="paper-card space-y-3 p-4">
            <h3 className="font-[var(--font-title)] text-2xl">{title}</h3>
            {items.length === 0 ? (
              <p className="text-sm text-brand-text/70">暂无订单。</p>
            ) : (
              <div className="space-y-3">
                {items.map((order) => {
                  const recipe = normalizeRelation(order.recipes);
                  const reward = normalizeRelation(order.order_rewards) ?? {
                    kiss_count: 0,
                    hug_count: 0
                  };
                  return (
                    <article key={order.id} className="rounded-2xl border border-black/10 bg-white/80 p-3">
                      <p className="text-sm font-semibold">{recipe?.title ?? "未知菜谱"}</p>
                      <p className="mt-1 text-xs text-brand-text/70">
                        {reward.kiss_count} 个亲亲 + {reward.hug_count} 个抱抱
                      </p>
                      {order.note ? <p className="mt-1 text-xs text-brand-text/80">"{order.note}"</p> : null}
                      <div className="mt-2 flex gap-2">
                        {order.status === "requested" ? (
                          <button
                            type="button"
                            disabled={busy === order.id}
                            onClick={() => transitionOrder(order.id, "accepted")}
                            className="stamp-button rounded-full bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-70"
                          >
                            接单
                          </button>
                        ) : null}
                        {order.status === "accepted" ? (
                          <button
                            type="button"
                            disabled={busy === order.id}
                            onClick={() => transitionOrder(order.id, "cooked")}
                            className="stamp-button rounded-full bg-brand-accent px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-70"
                          >
                            标记已做完
                          </button>
                        ) : null}
                        {order.status === "cooked" ? (
                          <button
                            type="button"
                            disabled={busy === order.id}
                            onClick={() => redeemOrder(order.id, reward.kiss_count, reward.hug_count)}
                            className="stamp-button rounded-full bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-70"
                          >
                            兑现
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
