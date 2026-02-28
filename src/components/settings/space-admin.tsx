"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { UserSpace } from "@/lib/spaces";

type SpaceAdminProps = {
  spaces: UserSpace[];
  activeSpaceId: string | null;
};

export function SpaceAdmin({ spaces, activeSpaceId }: SpaceAdminProps) {
  const router = useRouter();
  const [createName, setCreateName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [inviteDays, setInviteDays] = useState(7);
  const [busy, setBusy] = useState<"create" | "join" | "invite" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [inviteResult, setInviteResult] = useState<{ joinUrl: string; code: string } | null>(null);

  const activeSpace = useMemo(() => {
    return spaces.find((space) => space.space_id === activeSpaceId) ?? null;
  }, [spaces, activeSpaceId]);

  const canInvite = activeSpace?.role === "owner" || activeSpace?.role === "admin";

  function roleLabel(role?: "owner" | "admin" | "member") {
    if (role === "owner") return "拥有者";
    if (role === "admin") return "管理员";
    return "成员";
  }

  async function createSpace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!createName.trim()) return;
    setBusy("create");
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: createName.trim() })
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "创建空间失败。");
      setCreateName("");
      setSuccess("空间创建成功。");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败。");
    } finally {
      setBusy(null);
    }
  }

  async function joinSpace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!joinCode.trim()) return;
    setBusy("join");
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/spaces/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: joinCode.trim() })
      });
      const payload = (await response.json()) as { error?: string; spaceId?: string };
      if (!response.ok) throw new Error(payload.error ?? "加入空间失败。");
      setJoinCode("");
      setSuccess("已加入空间。");
      if (payload.spaceId) {
        router.push(`/settings?space=${payload.spaceId}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败。");
    } finally {
      setBusy(null);
    }
  }

  async function createInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeSpaceId) return;
    setBusy("invite");
    setError(null);
    setSuccess(null);
    setInviteResult(null);
    try {
      const response = await fetch(`/api/spaces/${activeSpaceId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: inviteRole, expiresInDays: inviteDays })
      });
      const payload = (await response.json()) as {
        error?: string;
        joinUrl?: string;
        invitation?: { code?: string };
      };
      if (!response.ok) throw new Error(payload.error ?? "生成邀请失败。");
      setInviteResult({ joinUrl: payload.joinUrl ?? "", code: payload.invitation?.code ?? "" });
      setSuccess("邀请已生成。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败。");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-4">
      <form className="paper-card space-y-3 p-5" onSubmit={createSpace}>
        <h2 className="font-[var(--font-title)] text-3xl">创建空间</h2>
        <input
          className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
          placeholder="我们的厨房"
          value={createName}
          onChange={(event) => setCreateName(event.target.value)}
        />
        <button
          type="submit"
          disabled={busy === "create"}
          className="stamp-button rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
        >
          {busy === "create" ? "创建中..." : "创建"}
        </button>
      </form>

      <form className="paper-card space-y-3 p-5" onSubmit={joinSpace}>
        <h2 className="font-[var(--font-title)] text-3xl">加入空间</h2>
        <input
          className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
          placeholder="邀请码"
          value={joinCode}
          onChange={(event) => setJoinCode(event.target.value)}
        />
        <button
          type="submit"
          disabled={busy === "join"}
          className="stamp-button rounded-full bg-brand-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
        >
          {busy === "join" ? "加入中..." : "加入"}
        </button>
      </form>

      <form className="paper-card space-y-3 p-5" onSubmit={createInvite}>
        <h2 className="font-[var(--font-title)] text-3xl">生成邀请</h2>
        {!activeSpaceId ? (
          <p className="text-sm text-brand-text/80">请先选择空间。</p>
        ) : !canInvite ? (
          <p className="text-sm text-brand-text/80">
            你当前角色是 <strong>{roleLabel(activeSpace?.role)}</strong>，只有拥有者/管理员可以生成邀请。
          </p>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span className="font-medium">邀请角色</span>
                <select
                  className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
                  value={inviteRole}
                  onChange={(event) => setInviteRole(event.target.value as "admin" | "member")}
                >
                  <option value="member">成员</option>
                  <option value="admin">管理员</option>
                </select>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">有效期（天）</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
                  value={inviteDays}
                  onChange={(event) => setInviteDays(Number(event.target.value) || 7)}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy === "invite"}
              className="stamp-button rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
            >
              {busy === "invite" ? "生成中..." : "生成邀请"}
            </button>
            {inviteResult ? (
              <div className="rounded-xl border border-black/10 bg-white/80 p-3 text-xs">
                <p>
                  <strong>邀请码：</strong> {inviteResult.code}
                </p>
                <p className="break-all">
                  <strong>链接：</strong> {inviteResult.joinUrl}
                </p>
              </div>
            ) : null}
          </>
        )}
      </form>

      {success ? <p className="text-sm text-brand-accent">{success}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </section>
  );
}
