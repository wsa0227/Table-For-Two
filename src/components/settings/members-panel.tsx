"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type MemberRow = {
  user_id: string;
  role: "owner" | "admin" | "member";
  status: "active" | "invited";
  joined_at: string | null;
  users?: { email?: string | null; display_name?: string | null } | Array<{ email?: string | null; display_name?: string | null }> | null;
};

type MembersPanelProps = {
  spaceId: string | null;
  actorRole: "owner" | "admin" | "member" | null;
  actorUserId: string;
  initialMembers: MemberRow[];
};

function normalizeUser(member: MemberRow) {
  const raw = member.users;
  if (!raw) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

function canManage(actorRole: MembersPanelProps["actorRole"], targetRole: MemberRow["role"]) {
  if (!actorRole) return false;
  if (targetRole === "owner") return false;
  if (actorRole === "owner") return true;
  if (actorRole === "admin" && targetRole === "member") return true;
  return false;
}

function roleLabel(role: MemberRow["role"]) {
  if (role === "owner") return "拥有者";
  if (role === "admin") return "管理员";
  return "成员";
}

function statusLabel(status: MemberRow["status"]) {
  if (status === "active") return "已加入";
  return "邀请中";
}

export function MembersPanel({
  spaceId,
  actorRole,
  actorUserId,
  initialMembers
}: MembersPanelProps) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!spaceId) {
    return (
      <section className="paper-card p-5">
        <h2 className="font-[var(--font-title)] text-3xl">成员管理</h2>
        <p className="mt-2 text-sm text-brand-text/80">请先选择或创建空间。</p>
      </section>
    );
  }

  async function refreshMembers() {
    const response = await fetch(`/api/spaces/${spaceId}/members`);
    const payload = (await response.json()) as { members?: MemberRow[]; error?: string };
    if (!response.ok) {
      throw new Error(payload.error ?? "刷新成员列表失败。");
    }
    setMembers(payload.members ?? []);
    router.refresh();
  }

  async function changeRole(memberUserId: string, role: "admin" | "member") {
    setBusyKey(`role-${memberUserId}`);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/spaces/${spaceId}/members/${memberUserId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role })
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "修改角色失败。");
      setSuccess("成员角色已更新。");
      await refreshMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败。");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeMember(memberUserId: string) {
    setBusyKey(`remove-${memberUserId}`);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/spaces/${spaceId}/members/${memberUserId}`, {
        method: "DELETE"
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "移除成员失败。");
      setSuccess("成员已移除。");
      await refreshMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败。");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section className="paper-card space-y-3 p-5">
      <h2 className="font-[var(--font-title)] text-3xl">成员管理</h2>
      <div className="space-y-3">
        {members.map((member) => {
          const profile = normalizeUser(member);
          const manageable = canManage(actorRole, member.role) && member.user_id !== actorUserId;
          return (
            <article key={member.user_id} className="rounded-2xl border border-black/10 bg-white/80 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">
                    {profile?.display_name || profile?.email || member.user_id}
                  </p>
                  <p className="text-xs text-brand-text/70">
                    角色：{roleLabel(member.role)} | 状态：{statusLabel(member.status)}
                  </p>
                </div>
                {manageable ? (
                  <div className="flex items-center gap-2">
                    <select
                      className="rounded-lg border border-black/10 bg-white px-2 py-1 text-xs"
                      defaultValue={member.role}
                      onChange={(event) =>
                        changeRole(member.user_id, event.target.value as "admin" | "member")
                      }
                      disabled={busyKey?.includes(member.user_id)}
                    >
                      <option value="member">成员</option>
                      <option value="admin">管理员</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeMember(member.user_id)}
                      disabled={busyKey === `remove-${member.user_id}`}
                      className="stamp-button rounded-full bg-red-700 px-3 py-1 text-xs font-semibold text-white disabled:opacity-70"
                    >
                      移除
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-brand-text/60">无权限操作</p>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {success ? <p className="text-sm text-brand-accent">{success}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </section>
  );
}
