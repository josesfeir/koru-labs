"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requirePermission } from "@/src/lib/auth/guards";
import { audit } from "@/src/lib/community";
import { canEncrypt, encryptSecret } from "@/src/lib/crypto";
import { prisma } from "@/src/lib/db";
import { communityTarget, currentUrl, sendToMeta } from "@/src/lib/meta/capi";
import { buildServerEvent, isValidPixelId } from "@/src/lib/meta/events";
import { rateLimit } from "@/src/lib/rate-limit";

/** Un token vacío conserva el guardado: nunca se devuelve al navegador para editarlo. */
export async function saveMetaPixel(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        pixelId: z.string().trim(),
        accessToken: z.string().trim().max(1000),
        testEventCode: z.string().trim().max(40),
        enabled: z.string().optional(),
      })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "marketing.manage");
    if (!isValidPixelId(data.pixelId)) {
      throw new UserError("El ID del Pixel tiene solo números. Lo encuentras en el Administrador de eventos de Meta.");
    }
    if (data.testEventCode && !/^[A-Za-z0-9_-]+$/.test(data.testEventCode)) {
      throw new UserError("El código de prueba solo admite letras y números, como TEST12345.");
    }
    if (data.accessToken && data.accessToken.length < 20) {
      throw new UserError("Ese token parece incompleto. Cópialo de nuevo desde Meta.");
    }
    if (data.accessToken && !canEncrypt()) {
      throw new UserError("La plataforma aún no puede guardar tokens. Guarda solo el ID del Pixel por ahora.");
    }

    const values = {
      pixelId: data.pixelId,
      testEventCode: data.testEventCode || null,
      enabled: data.enabled === "on",
      ...(data.accessToken ? { accessTokenEnc: encryptSecret(data.accessToken), lastError: null } : {}),
    };
    await prisma.$transaction(async (tx) => {
      const config = await tx.metaPixelConfig.upsert({
        where: { communityId: community.id },
        create: { ...values, communityId: community.id },
        update: values,
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "metapixel.updated",
        targetType: "MetaPixelConfig",
        targetId: config.id,
        metadata: { pixelId: data.pixelId, enabled: values.enabled, tokenChanged: Boolean(data.accessToken) },
      });
    });
    revalidatePath(`/community/${data.slug}`, "layout");
    return "Pixel guardado.";
  });
}

export async function removeMetaPixel(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const { slug } = z.object({ slug: z.string() }).parse(fields(formData));
    const { community, user } = await requirePermission(slug, "marketing.manage");
    await prisma.$transaction(async (tx) => {
      const deleted = await tx.metaPixelConfig.deleteMany({ where: { communityId: community.id } });
      if (deleted.count > 0) {
        await audit(tx, {
          communityId: community.id,
          actorId: user.id,
          action: "metapixel.removed",
          targetType: "MetaPixelConfig",
          targetId: community.id,
        });
      }
    });
    revalidatePath(`/community/${slug}`, "layout");
    return "Pixel desconectado. Se borró el token.";
  });
}

/** Envía un PageView real y muestra la respuesta de Meta. Usa el código de prueba si existe. */
export async function testMetaPixel(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const { slug } = z.object({ slug: z.string() }).parse(fields(formData));
    const { community, user } = await requirePermission(slug, "marketing.manage");
    await rateLimit(`metapixel-test:${community.id}`, 10, 3600);
    const target = await communityTarget(community.id);
    if (!target) throw new UserError("Activa el Pixel antes de probarlo.");
    if (!target.token) throw new UserError("Guarda el token de la API de Conversiones para enviar una prueba.");
    const result = await sendToMeta(
      target,
      buildServerEvent({
        name: "PageView",
        eventId: randomUUID(),
        sourceUrl: await currentUrl(`/community/${slug}/about`),
        user: { id: user.id, email: user.email },
      }),
    );
    revalidatePath(`/community/${slug}/admin/marketing`);
    if (!result.ok) throw new UserError(`Meta rechazó el evento: ${result.error}`);
    return target.testEventCode
      ? "Meta recibió el evento. Revisa la pestaña Probar eventos en el Administrador de eventos."
      : "Meta recibió el evento. Puede tardar unos minutos en aparecer.";
  });
}
