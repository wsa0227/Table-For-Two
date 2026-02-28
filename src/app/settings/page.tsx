import { SiteShell } from "@/components/site-shell";
import { requireUser } from "@/lib/auth";
import { getUserSpaces, resolveSpaceId } from "@/lib/spaces";
import { SpaceSwitcher } from "@/components/space/space-switcher";
import { SpaceAdmin } from "@/components/settings/space-admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MembersPanel } from "@/components/settings/members-panel";

type PageProps = {
  searchParams: Promise<{ space?: string }>;
};

type MemberWithProfile = {
  user_id: string;
  role: "owner" | "admin" | "member";
  status: "active" | "invited";
  joined_at: string | null;
  users?:
    | { email?: string | null; display_name?: string | null }
    | Array<{ email?: string | null; display_name?: string | null }>
    | null;
};

export default async function SettingsPage({ searchParams }: PageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const spaces = await getUserSpaces(user.id);
  const activeSpaceId = resolveSpaceId(spaces, params.space);
  const actorRole = spaces.find((space) => space.space_id === activeSpaceId)?.role ?? null;

  let members: MemberWithProfile[] = [];

  if (activeSpaceId) {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from("space_members")
      .select("user_id,role,status,joined_at,users(email,display_name)")
      .eq("space_id", activeSpaceId)
      .order("joined_at", { ascending: true });
    members = (data ?? []) as MemberWithProfile[];
  }

  return (
    <SiteShell>
      <section className="space-y-4">
        <article className="paper-card space-y-3 p-6">
          <p className="text-xs uppercase tracking-[0.25em] text-brand-text/60">设置</p>
          <h1 className="font-[var(--font-title)] text-4xl">空间设置</h1>
          <p className="text-sm text-brand-text/80">
            管理空间、邀请成员、使用邀请码加入空间。
          </p>
          {spaces.length > 0 ? (
            <SpaceSwitcher spaces={spaces} activeSpaceId={activeSpaceId ?? spaces[0].space_id} basePath="/settings" />
          ) : (
            <p className="text-sm text-brand-text/80">还没有空间，在下面创建第一个空间。</p>
          )}
        </article>

        <SpaceAdmin spaces={spaces} activeSpaceId={activeSpaceId} />
        <MembersPanel
          spaceId={activeSpaceId}
          actorRole={actorRole}
          actorUserId={user.id}
          initialMembers={members}
        />
      </section>
    </SiteShell>
  );
}
