"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type RecipeStepState = {
  stepNo: number;
  title: string;
  instruction: string;
  imageUrl: string;
};

type RecipeFormProps = {
  mode: "create" | "edit";
  spaceId: string;
  recipeId?: string;
  initial?: {
    title: string;
    description: string;
    durationMinutes: number;
    difficulty: "easy" | "medium" | "hard";
    tags: string[];
    steps: RecipeStepState[];
  };
};

function normalizeSteps(steps?: RecipeStepState[]) {
  if (!steps || steps.length === 0) {
    return [{ stepNo: 1, title: "", instruction: "", imageUrl: "" }];
  }
  return steps.map((step, index) => ({ ...step, stepNo: index + 1 }));
}

export function RecipeForm({ mode, spaceId, recipeId, initial }: RecipeFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [durationMinutes, setDurationMinutes] = useState(initial?.durationMinutes ?? 25);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    initial?.difficulty ?? "easy"
  );
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [steps, setSteps] = useState<RecipeStepState[]>(normalizeSteps(initial?.steps));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid = useMemo(() => {
    return title.trim().length > 0 && steps.some((step) => step.instruction.trim().length > 0);
  }, [title, steps]);

  function addStep() {
    setSteps((prev) => [
      ...prev,
      {
        stepNo: prev.length + 1,
        title: "",
        instruction: "",
        imageUrl: ""
      }
    ]);
  }

  function removeStep(stepNo: number) {
    setSteps((prev) =>
      prev
        .filter((step) => step.stepNo !== stepNo)
        .map((step, index) => ({ ...step, stepNo: index + 1 }))
    );
  }

  function updateStep(stepNo: number, field: keyof RecipeStepState, value: string) {
    setSteps((prev) =>
      prev.map((step) => (step.stepNo === stepNo ? { ...step, [field]: value } : step))
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValid) return;

    setSubmitting(true);
    setError(null);

    const payload = {
      spaceId,
      title,
      description,
      durationMinutes,
      difficulty,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      steps: steps.map((step, index) => ({
        stepNo: index + 1,
        title: step.title,
        instruction: step.instruction,
        imageUrl: step.imageUrl
      }))
    };

    const endpoint = mode === "create" ? "/api/recipes" : `/api/recipes/${recipeId}`;
    const method = mode === "create" ? "POST" : "PATCH";

    try {
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = (await response.json().catch(() => null)) as
        | { error?: string; recipe?: { id: string } }
        | null;

      if (!response.ok) {
        setError(data?.error ?? "保存菜谱失败。");
        return;
      }

      if (mode === "create" && data?.recipe?.id) {
        router.push(`/recipes/${data.recipe.id}`);
        return;
      }

      if (mode === "edit" && recipeId) {
        router.push(`/recipes/${recipeId}`);
        return;
      }

      router.push("/recipes");
    } catch {
      setError("网络异常，请重试。");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="font-medium">菜名</span>
          <input
            className="w-full rounded-xl border border-black/10 bg-white px-4 py-2.5"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </label>
        <label className="space-y-2 text-sm">
          <span className="font-medium">时长（分钟）</span>
          <input
            className="w-full rounded-xl border border-black/10 bg-white px-4 py-2.5"
            type="number"
            min={1}
            value={durationMinutes}
            onChange={(event) => setDurationMinutes(Number(event.target.value) || 1)}
          />
        </label>
      </div>

      <label className="space-y-2 text-sm">
        <span className="font-medium">简介</span>
        <textarea
          className="w-full rounded-xl border border-black/10 bg-white px-4 py-2.5"
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="font-medium">难度</span>
          <select
            className="w-full rounded-xl border border-black/10 bg-white px-4 py-2.5"
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value as "easy" | "medium" | "hard")}
          >
            <option value="easy">简单</option>
            <option value="medium">中等</option>
            <option value="hard">困难</option>
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="font-medium">标签（用逗号分隔）</span>
          <input
            className="w-full rounded-xl border border-black/10 bg-white px-4 py-2.5"
            placeholder="快手, 晚餐, 家常"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
          />
        </label>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-[var(--font-title)] text-2xl">步骤</h3>
          <button
            type="button"
            onClick={addStep}
            className="stamp-button rounded-full bg-brand-accent px-4 py-2 text-sm font-semibold text-white"
          >
            新增步骤
          </button>
        </div>
        {steps.map((step) => (
          <article key={step.stepNo} className="rounded-2xl border border-black/10 bg-white/80 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">第 {step.stepNo} 步</p>
              {steps.length > 1 ? (
                <button
                  type="button"
                  className="text-xs text-red-700"
                  onClick={() => removeStep(step.stepNo)}
                >
                  删除
                </button>
              ) : null}
            </div>
            <div className="space-y-3">
              <input
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm"
                placeholder="步骤标题（可选）"
                value={step.title}
                onChange={(event) => updateStep(step.stepNo, "title", event.target.value)}
              />
              <textarea
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm"
                rows={3}
                placeholder="描述这一步该怎么做..."
                value={step.instruction}
                onChange={(event) => updateStep(step.stepNo, "instruction", event.target.value)}
                required
              />
              <input
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm"
                placeholder="这一步的图片链接（可选）"
                value={step.imageUrl}
                onChange={(event) => updateStep(step.stepNo, "imageUrl", event.target.value)}
              />
            </div>
          </article>
        ))}
      </section>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button
        className="stamp-button rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        type="submit"
        disabled={!isValid || submitting}
      >
        {submitting ? "保存中..." : mode === "create" ? "创建菜谱" : "保存修改"}
      </button>
    </form>
  );
}
