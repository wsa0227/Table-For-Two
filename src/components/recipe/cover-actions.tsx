"use client";

import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type CoverActionsProps = {
  recipeId: string;
};

export function CoverActions({ recipeId }: CoverActionsProps) {
  const [prompt, setPrompt] = useState("温暖家常摆盘，自然光，胶片质感");
  const [imageUrl, setImageUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generateAiCover() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`/api/recipes/${recipeId}/cover/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt })
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "AI 生成封面失败。");
        return;
      }
      setMessage("AI 封面已更新，刷新页面可查看。");
    } catch {
      setError("网络异常，请重试。");
    } finally {
      setLoading(false);
    }
  }

  async function updateCoverFromUrl() {
    if (!imageUrl.trim()) return;
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`/api/recipes/${recipeId}/cover/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl })
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "更新封面链接失败。");
        return;
      }
      setMessage("封面链接已更新，刷新页面可查看。");
    } catch {
      setError("网络异常，请重试。");
    } finally {
      setLoading(false);
    }
  }

  async function uploadFileCover() {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("文件大小不能超过 5MB。");
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const signedResponse = await fetch("/api/storage/signed-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeId,
          filename: file.name,
          contentType: file.type || "image/jpeg"
        })
      });
      const signedPayload = (await signedResponse.json()) as {
        error?: string;
        path?: string;
        token?: string;
        publicUrl?: string;
        bucket?: string;
      };
      if (!signedResponse.ok || !signedPayload.path || !signedPayload.token || !signedPayload.bucket) {
        throw new Error(signedPayload.error ?? "获取上传签名失败。");
      }

      const supabase = createBrowserSupabaseClient();
      const { error: uploadError } = await supabase.storage
        .from(signedPayload.bucket)
        .uploadToSignedUrl(signedPayload.path, signedPayload.token, file);
      if (uploadError) throw new Error(uploadError.message);

      const updateResponse = await fetch(`/api/recipes/${recipeId}/cover/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: signedPayload.publicUrl })
      });
      const updatePayload = (await updateResponse.json()) as { error?: string };
      if (!updateResponse.ok) {
        throw new Error(updatePayload.error ?? "上传成功但绑定封面失败。");
      }

      setMessage("封面上传并更新成功，刷新页面可查看。");
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-black/10 bg-white/70 p-4">
      <h3 className="font-[var(--font-title)] text-2xl">封面操作</h3>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">AI 生成提示词</span>
        <input
          className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
      </label>
      <button
        type="button"
        disabled={loading}
        className="stamp-button rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
        onClick={generateAiCover}
      >
        {loading ? "处理中..." : "生成 AI 封面"}
      </button>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">上传封面文件</span>
        <input
          className="block w-full rounded-xl border border-black/10 bg-white px-3 py-2"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </label>
      <button
        type="button"
        disabled={loading || !file}
        className="stamp-button rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
        onClick={uploadFileCover}
      >
        上传封面文件
      </button>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">或手动填写封面链接</span>
        <input
          className="w-full rounded-xl border border-black/10 bg-white px-3 py-2"
          placeholder="https://..."
          value={imageUrl}
          onChange={(event) => setImageUrl(event.target.value)}
        />
      </label>
      <button
        type="button"
        disabled={loading || !imageUrl.trim()}
        className="stamp-button rounded-full bg-brand-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
        onClick={updateCoverFromUrl}
      >
        更新封面链接
      </button>
      {message ? <p className="text-sm text-brand-accent">{message}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </section>
  );
}
