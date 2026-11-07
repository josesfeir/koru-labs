import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";

import { decryptSecret } from "../crypto";
import { prisma } from "../db";
import { buildServerEvent, CONSENT_COOKIE, type BrowserEvent, type CustomData, type MetaEventName } from "./events";

const GRAPH_VERSION = process.env.META_GRAPH_VERSION ?? "v26.0";

type Target = { pixelId: string; token: string | null; testEventCode?: string | null; communityId?: string };
type SendResult = { ok: true } | { ok: false; error: string };

export async function hasConsent() {
  return (await cookies()).get(CONSENT_COOKIE)?.value === "granted";
}

export async function consentState(): Promise<"granted" | "denied" | null> {
  const value = (await cookies()).get(CONSENT_COOKIE)?.value;
  return value === "granted" || value === "denied" ? value : null;
}

/** URL real de la petición, incluido un dominio de marca blanca. */
export async function currentUrl(path: string) {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const proto = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}${path}`;
}

async function requestContext() {
  const [list, jar] = await Promise.all([headers(), cookies()]);
  return {
    ip: list.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
    userAgent: list.get("user-agent"),
    fbp: jar.get("_fbp")?.value ?? null,
    fbc: jar.get("_fbc")?.value ?? null,
  };
}

export function platformTarget(): Target | null {
  const pixelId = process.env.META_PIXEL_ID;
  if (!pixelId) return null;
  return { pixelId, token: process.env.META_CAPI_TOKEN || null, testEventCode: process.env.META_TEST_EVENT_CODE || null };
}

export async function communityTarget(communityId: string): Promise<Target | null> {
  const config = await prisma.metaPixelConfig.findUnique({ where: { communityId } });
  if (!config?.enabled) return null;
  return {
    pixelId: config.pixelId,
    token: config.accessTokenEnc ? decryptSecret(config.accessTokenEnc) : null,
    testEventCode: config.testEventCode,
    communityId,
  };
}

/** Envía de inmediato y devuelve el error de Meta, sin incluir nunca el token. */
export async function sendToMeta(target: Target, event: ReturnType<typeof buildServerEvent>): Promise<SendResult> {
  if (!target.token) return { ok: false, error: "Falta el token de la API de Conversiones." };
  let result: SendResult;
  try {
    const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${target.pixelId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [event],
        ...(target.testEventCode ? { test_event_code: target.testEventCode } : {}),
        access_token: target.token,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) {
      result = { ok: true };
    } else {
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      result = { ok: false, error: (body?.error?.message ?? `Meta respondió ${response.status}`).slice(0, 300) };
    }
  } catch {
    result = { ok: false, error: "No se pudo conectar con Meta." };
  }
  if (target.communityId) {
    await prisma.metaPixelConfig
      .update({
        where: { communityId: target.communityId },
        data: result.ok ? { lastEventAt: new Date(), lastError: null } : { lastError: result.error },
      })
      .catch(() => undefined);
  }
  return result;
}

type TrackInput = {
  name: MetaEventName;
  path: string;
  user?: { id: string; email: string } | null;
  data?: CustomData;
  eventId?: string;
};

/**
 * Programa el envío por servidor después de responder, para no frenar la página.
 * Sin consentimiento no se envía nada. Devuelve el eventId para que el navegador lo repita.
 */
export async function track(targets: (Target | null)[], input: TrackInput) {
  const eventId = input.eventId ?? randomUUID();
  const active = targets.filter((target): target is Target => Boolean(target?.token));
  if (active.length === 0 || !(await hasConsent())) return eventId;
  const event = buildServerEvent({
    ...(await requestContext()),
    name: input.name,
    eventId,
    sourceUrl: await currentUrl(input.path),
    user: input.user,
    data: input.data,
  });
  after(async () => {
    await Promise.all(active.map((target) => sendToMeta(target, event)));
  });
  return eventId;
}

/** Eventos de una página: se envían por servidor y el navegador los repite con el mismo id. */
export async function pageEvents(
  target: Target | null,
  path: string,
  events: { name: MetaEventName; data?: CustomData }[],
  user?: { id: string; email: string } | null,
): Promise<BrowserEvent[]> {
  if (!target) return [];
  return Promise.all(
    events.map(async (event) => ({
      pixelId: target.pixelId,
      name: event.name,
      data: event.data,
      eventId: await track([target], { name: event.name, path, user, data: event.data }),
    })),
  );
}
