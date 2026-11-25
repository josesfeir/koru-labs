"use client";

/* eslint-disable @next/next/no-img-element -- ilustraciones estáticas de /public/kairu */
import { X } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties } from "react";

import { markMaskSeen } from "@/src/actions/masks";
import { arokiSrc } from "@/src/lib/kairu";
import { maskSrc, type MaskDefinition } from "@/src/lib/kairu-masks";

/** Aroki avisa, sin bloquear la página, que se desbloqueó una máscara. */
export function MaskCelebration({ slug, pending }: { slug: string; pending: MaskDefinition[] }) {
  const [closed, setClosed] = useState<string[]>([]);
  const queue = pending.filter((mask) => !closed.includes(mask.key));
  const mask = queue[0];
  if (!mask) return null;

  function dismiss() {
    setClosed((keys) => [...keys, mask.key]);
    void markMaskSeen(slug, mask.key);
  }

  return (
    <section
      className="mask-celebration no-print"
      key={mask.key}
      role="status"
      style={{ "--aura": mask.aura, "--mask-art": `url(${maskSrc(mask.key)})` } as CSSProperties}
    >
      <button className="mask-celebration__close" type="button" onClick={dismiss} aria-label="Cerrar">
        <X size={18} aria-hidden />
      </button>
      <span className="mask-celebration__art">
        <span className="mask-art__shadow" />
        <img src={maskSrc(mask.key)} alt="" width={132} height={132} />
      </span>
      <div className="mask-celebration__text">
        <p className="mask-celebration__lead">
          <img src={arokiSrc("exito")} alt="" width={44} height={44} />
          ¡Desbloqueaste una máscara!
        </p>
        <strong>{mask.title}</strong>
        <div className="row">
          <button className="button button--small button--primary" type="button" onClick={dismiss}>
            {queue.length > 1 ? `Siguiente (${queue.length - 1})` : "Genial"}
          </button>
          <Link className="link small" href={`/community/${slug}/leaderboard#mascaras`} onClick={dismiss}>Ver mis máscaras</Link>
        </div>
      </div>
    </section>
  );
}
