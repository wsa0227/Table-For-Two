import Link from "next/link";

type TopNavProps = {
  userEmail?: string;
};

export function TopNav({ userEmail }: TopNavProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-black/10 bg-brand-paper/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 md:px-6">
        <Link className="text-xl font-semibold tracking-wide" href="/">
          爱的菜谱
        </Link>
        <nav className="hidden gap-4 text-sm md:flex">
          <Link className="hover:text-brand-primary" href="/recipes">
            菜谱
          </Link>
          <Link className="hover:text-brand-primary" href="/orders">
            点菜
          </Link>
          <Link className="hover:text-brand-primary" href="/ledger">
            账本
          </Link>
          <Link className="hover:text-brand-primary" href="/settings">
            设置
          </Link>
        </nav>
        <div className="flex items-center gap-3 text-sm">
          {userEmail ? (
            <>
              <span className="hidden text-brand-text/80 sm:inline">{userEmail}</span>
              <form action="/api/auth/signout" method="post">
                <button
                  className="stamp-button rounded-full bg-brand-primary px-3 py-1.5 font-medium text-white"
                  type="submit"
                >
                  退出登录
                </button>
              </form>
            </>
          ) : (
            <Link
              className="stamp-button rounded-full bg-brand-primary px-3 py-1.5 font-medium text-white"
              href="/login"
            >
              登录
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
