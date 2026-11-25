"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { visitCommunity } from "@/src/actions/masks";
import { dayKey } from "@/src/lib/gamification/levels";

/** Registra la primera entrada de cada día, aunque la pestaña quede abierta de un día para otro. */
export function VisitTracker({ slug, timezone, lastDay }: { slug: string; timezone: string; lastDay: string | null }) {
  const pathname = usePathname();
  const registered = useRef(lastDay);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== "visible") return;
      const today = dayKey(new Date(), timezone);
      if (registered.current === today) return;
      registered.current = today;
      void visitCommunity(slug);
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [pathname, slug, timezone]);

  return null;
}
