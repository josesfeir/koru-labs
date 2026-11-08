"use client";

import { Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Muestra el tiempo restante y entrega el formulario cuando se agota. */
export function Countdown({ deadline, formId }: { deadline: string; formId: string }) {
  const end = new Date(deadline).getTime();
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));
  const submitted = useRef(false);

  useEffect(() => {
    const tick = () => {
      const remaining = Math.max(0, end - Date.now());
      setLeft(remaining);
      if (remaining === 0 && !submitted.current) {
        submitted.current = true;
        const form = document.getElementById(formId) as HTMLFormElement | null;
        if (form) {
          form.dataset.skipConfirm = "1";
          form.requestSubmit();
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [end, formId]);

  const minutes = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);
  const urgent = left < 60_000;
  const warning = left < 5 * 60_000;
  return (
    <div className={`countdown${urgent ? " countdown--urgent" : warning ? " countdown--warning" : ""}`} role="timer" aria-label="Tiempo restante">
      <Timer size={16} aria-hidden />
      <span>{String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}</span>
      {/* Solo se anuncian los umbrales, no cada segundo. */}
      <span className="sr-only" aria-live="assertive">
        {urgent ? "Queda menos de un minuto." : warning ? "Quedan menos de cinco minutos." : ""}
      </span>
    </div>
  );
}
