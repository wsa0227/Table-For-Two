import { redirect } from "next/navigation";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { getCurrentUser } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-12">
      <section className="paper-card w-full space-y-5 p-6">
        <p className="text-xs uppercase tracking-[0.28em] text-brand-text/60">爱的菜谱</p>
        <h1 className="font-[var(--font-title)] text-3xl text-brand-text">欢迎回来</h1>
        <p className="text-sm text-brand-text/80">
          使用邮箱魔法链接登录，进入你们的私密菜谱空间。
        </p>
        <LoginForm />
      </section>
    </main>
  );
}
