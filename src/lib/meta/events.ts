import { createHash } from "node:crypto";

/** Cookie de consentimiento: "granted" o "denied". Sin ella, no se mide nada. */
export const CONSENT_COOKIE = "koru_consent";

export const metaEventNames = [
  "PageView",
  "ViewContent",
  "CompleteRegistration",
  "Lead",
  "InitiateCheckout",
  "Purchase",
] as const;
export type MetaEventName = (typeof metaEventNames)[number];

export type CustomData = {
  value?: number;
  currency?: string;
  content_name?: string;
  content_category?: string;
  content_ids?: string[];
};

/** Evento que el navegador repite con el mismo eventId para que Meta no lo cuente dos veces. */
export type BrowserEvent = { pixelId: string; name: MetaEventName; eventId: string; data?: CustomData };

export type EventInput = {
  name: MetaEventName;
  eventId: string;
  sourceUrl: string;
  user?: { id: string; email: string } | null;
  ip?: string | null;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  data?: CustomData;
  /** Segundos Unix. Por defecto, ahora. */
  time?: number;
};

export function isValidPixelId(value: string) {
  return /^\d{6,20}$/.test(value);
}

/** Meta exige SHA-256 sobre el valor normalizado: sin espacios y en minúsculas. */
export function hashForMeta(value: string) {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

/** Arma un evento para la API de Conversiones. Los datos personales salen siempre con hash. */
export function buildServerEvent(input: EventInput) {
  const userData: Record<string, string | string[]> = {};
  if (input.user) {
    userData.em = [hashForMeta(input.user.email)];
    userData.external_id = [hashForMeta(input.user.id)];
  }
  if (input.ip) userData.client_ip_address = input.ip;
  if (input.userAgent) userData.client_user_agent = input.userAgent;
  if (input.fbp) userData.fbp = input.fbp;
  if (input.fbc) userData.fbc = input.fbc;

  const customData = Object.fromEntries(
    Object.entries(input.data ?? {}).filter(([, value]) => value !== undefined && value !== ""),
  );
  return {
    event_name: input.name,
    event_time: input.time ?? Math.floor(Date.now() / 1000),
    event_id: input.eventId,
    action_source: "website",
    event_source_url: input.sourceUrl,
    user_data: userData,
    ...(Object.keys(customData).length > 0 ? { custom_data: customData } : {}),
  };
}

/** Extrae el slug si `next` apunta a una comunidad, para atribuirle el registro. */
export function communitySlugFromPath(path: string | null | undefined) {
  return path?.match(/^\/community\/([a-z0-9-]+)(?:\/|$)/)?.[1] ?? null;
}
