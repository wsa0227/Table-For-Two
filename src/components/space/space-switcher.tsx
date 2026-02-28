import Link from "next/link";
import type { UserSpace } from "@/lib/spaces";

type SpaceSwitcherProps = {
  spaces: UserSpace[];
  activeSpaceId: string;
  basePath: string;
};

function roleLabel(role: UserSpace["role"]) {
  if (role === "owner") return "拥有者";
  if (role === "admin") return "管理员";
  return "成员";
}

export function SpaceSwitcher({ spaces, activeSpaceId, basePath }: SpaceSwitcherProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {spaces.map((space) => {
        const isActive = space.space_id === activeSpaceId;
        return (
          <Link
            key={space.space_id}
            href={`${basePath}?space=${space.space_id}`}
            className={[
              "rounded-full border px-3 py-1.5 text-xs font-semibold tracking-wide",
              isActive
                ? "border-brand-primary bg-brand-primary text-white"
                : "border-black/10 bg-white/70 text-brand-text hover:border-brand-primary/40"
            ].join(" ")}
          >
            {space.spaces?.name ?? "未命名空间"}（{roleLabel(space.role)}）
          </Link>
        );
      })}
    </div>
  );
}
