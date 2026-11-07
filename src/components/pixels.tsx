import { getHostBrand, platformBrand } from "@/src/lib/brand";
import { getCurrentUser } from "@/src/lib/auth/session";
import { communityTarget, consentState, pageEvents, platformTarget } from "@/src/lib/meta/capi";
import type { CustomData } from "@/src/lib/meta/events";

import { MetaPixel } from "./meta-pixel";

/** Pixel propio de Koru Hub. Nunca se carga en un dominio de marca blanca. */
export async function PlatformPixel({ path }: { path: string }) {
  const target = platformTarget();
  if (!target || (await getHostBrand()).whiteLabel) return null;
  const user = await getCurrentUser();
  const events = await pageEvents(target, path, [{ name: "PageView" }], user);
  return (
    <MetaPixel pixels={[target.pixelId]} events={events} initialConsent={await consentState()} brandName={platformBrand.name} />
  );
}

/** Pixel del dueño: solo en las páginas públicas de su comunidad, nunca dentro del área de miembros. */
export async function CommunityPixel({
  communityId,
  path,
  brandName,
  content,
}: {
  communityId: string;
  path: string;
  brandName: string;
  content?: CustomData;
}) {
  const target = await communityTarget(communityId);
  if (!target) return null;
  const user = await getCurrentUser();
  const events = await pageEvents(
    target,
    path,
    [{ name: "PageView" }, ...(content ? [{ name: "ViewContent" as const, data: content }] : [])],
    user,
  );
  return <MetaPixel pixels={[target.pixelId]} events={events} initialConsent={await consentState()} brandName={brandName} />;
}
