import type { ReactNode } from "react";
import { TopNav } from "@/components/top-nav";
import { getCurrentUser } from "@/lib/auth";

type SiteShellProps = {
  children: ReactNode;
};

export async function SiteShell({ children }: SiteShellProps) {
  const user = await getCurrentUser();

  return (
    <div className="min-h-screen">
      <TopNav userEmail={user?.email} />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6 md:py-8">{children}</main>
    </div>
  );
}

