"use client";

/* eslint-disable @next/next/no-img-element -- ilustración estática de /public/kairu */
import Link from "next/link";
import { useState } from "react";

import { arokiSrc, arokiWelcomeCookie } from "@/src/lib/kairu";

/** Mensaje de bienvenida de Aroki. Se oculta para siempre al cerrarlo (cookie, sin parpadeo al recargar). */
export function ArokiWelcome({ slug }: { slug: string }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  function dismiss() {
    document.cookie = `${arokiWelcomeCookie(slug)}=1; path=/; max-age=31536000; samesite=lax`;
    setOpen(false);
  }

  return (
    <section className="aroki-welcome" aria-label="Mensaje de Aroki">
      <img className="aroki-welcome__art" src={arokiSrc("guia")} alt="" width={96} height={96} />
      <div className="aroki-welcome__bubble">
        <strong>¡Bienvenido a Kairu!</strong>
        <p>Aquí tu aprendizaje, esfuerzo y colaboración te hacen avanzar.</p>
        <div className="row">
          <button className="button button--small button--primary" type="button" onClick={dismiss}>Entendido</button>
          <Link className="link small" href={`/community/${slug}/leaderboard`}>Ver niveles y etapas</Link>
        </div>
      </div>
    </section>
  );
}
