import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { badRequest, serverError } from "@/lib/http";

export async function POST(request: NextRequest) {
  const payload = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = payload?.email?.trim().toLowerCase();

  if (!email) {
    return badRequest("邮箱不能为空。");
  }

  const supabase = await createServerSupabaseClient();
  const origin = request.nextUrl.origin;

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/`
    }
  });

  if (error) {
    return serverError(error.message);
  }

  return NextResponse.json({ message: "魔法链接已发送，请检查邮箱。" });
}
