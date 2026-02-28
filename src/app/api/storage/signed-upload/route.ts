import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { badRequest, forbidden, notFound, serverError, unauthorized } from "@/lib/http";
import { getStorageBucket } from "@/lib/env";

type SignedUploadInput = {
  recipeId?: string;
  filename?: string;
  contentType?: string;
};

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function sanitizeFilename(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as SignedUploadInput | null;
  const recipeId = body?.recipeId?.trim();
  const filename = body?.filename?.trim();
  const contentType = body?.contentType?.trim();

  if (!recipeId || !filename || !contentType) {
    return badRequest("recipeId、filename、contentType 不能为空。");
  }
  if (!allowedTypes.has(contentType)) {
    return badRequest("仅支持 jpeg/png/webp 图片。");
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return unauthorized();

  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .select("id,space_id")
    .eq("id", recipeId)
    .maybeSingle();
  if (recipeError) return serverError(recipeError.message);
  if (!recipe) return notFound("菜谱不存在。");

  const { data: member, error: memberError } = await supabase
    .from("space_members")
    .select("status")
    .eq("space_id", recipe.space_id)
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (memberError || !member || member.status !== "active") return forbidden();

  const bucket = getStorageBucket();
  const extension = filename.includes(".") ? filename.slice(filename.lastIndexOf(".")) : ".jpg";
  const safeFilename = sanitizeFilename(filename.replace(extension, ""));
  const path = [
    "spaces",
    recipe.space_id,
    "recipes",
    recipe.id,
    "cover",
    `${Date.now()}-${safeFilename}-${crypto.randomUUID().slice(0, 8)}${extension}`
  ].join("/");

  const admin = createSupabaseAdminClient();
  const { data: signedData, error: signedError } = await admin.storage
    .from(bucket)
    .createSignedUploadUrl(path);
  if (signedError || !signedData) {
    return serverError(signedError?.message ?? "生成上传签名失败。");
  }

  const {
    data: { publicUrl }
  } = admin.storage.from(bucket).getPublicUrl(path);

  return NextResponse.json({
    bucket,
    path,
    token: signedData.token,
    signedUrl: signedData.signedUrl,
    publicUrl
  });
}
