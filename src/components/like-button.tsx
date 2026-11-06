"use client";

import { Heart } from "lucide-react";
import { useOptimistic, useTransition } from "react";

import type { ActionResult } from "@/src/lib/action";

type Props = {
  action: (state: ActionResult, formData: FormData) => Promise<ActionResult>;
  fields: Record<string, string>;
  liked: boolean;
  count: number;
};

export function LikeButton({ action, fields, liked, count }: Props) {
  const [, startTransition] = useTransition();
  const [optimistic, toggle] = useOptimistic({ liked, count }, (state) => ({
    liked: !state.liked,
    count: state.count + (state.liked ? -1 : 1),
  }));

  function onClick() {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.set(name, value);
    startTransition(async () => {
      toggle(null);
      await action(null, data);
    });
  }

  return (
    <button
      type="button"
      className="meta-button"
      data-active={optimistic.liked || undefined}
      aria-pressed={optimistic.liked}
      aria-label={`Me gusta, ${optimistic.count}`}
      onClick={onClick}
    >
      <Heart size={16} aria-hidden fill={optimistic.liked ? "currentColor" : "none"} />
      {optimistic.count}
    </button>
  );
}
