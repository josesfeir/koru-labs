"use client";

import { useEffect, useState } from "react";

import { CONSENT_COOKIE, type BrowserEvent } from "@/src/lib/meta/events";

type Consent = "granted" | "denied" | null;
type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push: unknown;
  disablePushState?: boolean;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

const YEAR = 60 * 60 * 24 * 365;

function writeConsent(value: "granted" | "denied") {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${YEAR}; SameSite=Lax${secure}`;
}

/** Al retirar el consentimiento se borran también las cookies que deja Meta. */
function clearMetaCookies() {
  for (const name of ["_fbp", "_fbc"]) {
    document.cookie = `${name}=; Path=/; Max-Age=0`;
    document.cookie = `${name}=; Path=/; Max-Age=0; Domain=.${location.hostname.replace(/^www\./, "")}`;
  }
}

/** Equivale al fragmento oficial de Meta, sin script en línea. */
function loadPixelScript(): Fbq {
  if (window.fbq) return window.fbq;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  // Sin esto, Meta registra cada navegación interna, incluidas las del área de miembros.
  fbq.disablePushState = true;
  window.fbq = fbq;
  window._fbq = fbq;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  return fbq;
}

const initialized = new Set<string>();
const fired = new Set<string>();

function fire(pixels: string[], events: BrowserEvent[]) {
  const fbq = loadPixelScript();
  for (const pixelId of pixels) {
    if (initialized.has(pixelId)) continue;
    // Evita que Meta lea botones y textos de la página por su cuenta: solo se envía lo que elegimos.
    fbq("set", "autoConfig", false, pixelId);
    fbq("init", pixelId);
    initialized.add(pixelId);
  }
  for (const event of events) {
    if (fired.has(event.eventId)) continue;
    fired.add(event.eventId);
    fbq("trackSingle", event.pixelId, event.name, event.data ?? {}, { eventID: event.eventId });
  }
}

/**
 * Carga el Pixel solo después de que la persona acepta. Aceptar y rechazar
 * tienen el mismo peso visual, y la decisión se puede cambiar después.
 */
export function MetaPixel({
  pixels,
  events,
  initialConsent,
  brandName,
}: {
  pixels: string[];
  events: BrowserEvent[];
  initialConsent: Consent;
  brandName: string;
}) {
  const [consent, setConsent] = useState<Consent>(initialConsent);

  useEffect(() => {
    if (consent === "granted" && pixels.length > 0) fire(pixels, events);
  }, [consent, pixels, events]);

  if (consent !== null || pixels.length === 0) return null;

  function decide(value: "granted" | "denied") {
    writeConsent(value);
    if (value === "denied") clearMetaCookies();
    setConsent(value);
  }

  return (
    <div className="consent-banner" role="region" aria-label="Preferencias de medición">
      <p>
        <strong>¿Nos ayudas a medir?</strong> {brandName} usa el Pixel de Meta para saber qué anuncios traen
        visitas y registros. Solo se activa si lo aceptas, y puedes cambiar tu decisión cuando quieras.
      </p>
      <div className="consent-banner__actions">
        <button type="button" className="button button--quiet" onClick={() => decide("denied")}>
          Rechazar
        </button>
        <button type="button" className="button button--quiet" onClick={() => decide("granted")}>
          Aceptar
        </button>
      </div>
    </div>
  );
}

/** Borra la decisión y recarga, para que el aviso vuelva a aparecer. */
export function CookiePreferencesButton() {
  return (
    <button
      type="button"
      className="link-button"
      onClick={() => {
        document.cookie = `${CONSENT_COOKIE}=; Path=/; Max-Age=0`;
        clearMetaCookies();
        location.reload();
      }}
    >
      Preferencias de medición
    </button>
  );
}
