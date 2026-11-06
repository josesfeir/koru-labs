"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { generateApiKey } from "@/src/lib/api/http";
import { requirePermission } from "@/src/lib/auth/guards";
import { audit } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { normalizeDomain } from "@/src/lib/domain";

const MAX_ACTIVE_KEYS = 10;

/** Cambiar la marca o el dominio siempre vuelve a revisión: lo aprobado es lo que se ve. */
export async function requestWhiteLabel(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        brandName: z.string().trim().min(2, "Escribe el nombre de tu marca.").max(60),
        customDomain: z.string().trim().max(253),
        supportEmail: z.union([z.literal(""), z.email("Escribe un correo de soporte válido.")]),
        message: z.string().trim().max(1000),
      })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "whitelabel.manage");

    const customDomain = data.customDomain ? normalizeDomain(data.customDomain) : null;
    if (data.customDomain && !customDomain) {
      throw new UserError("Escribe un dominio propio válido, como aula.tuinstituto.cl.");
    }
    if (customDomain) {
      const taken = await prisma.whiteLabelConfig.findFirst({
        where: { customDomain, communityId: { not: community.id } },
      });
      if (taken) throw new UserError("Ese dominio ya está registrado.");
    }

    const values = {
      status: "PENDING" as const,
      brandName: data.brandName,
      customDomain,
      supportEmail: data.supportEmail || null,
      message: data.message || null,
      reviewNote: null,
      reviewedById: null,
      reviewedAt: null,
    };
    await prisma.$transaction(async (tx) => {
      const config = await tx.whiteLabelConfig.upsert({
        where: { communityId: community.id },
        create: { ...values, communityId: community.id },
        update: values,
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "whitelabel.requested",
        targetType: "WhiteLabelConfig",
        targetId: config.id,
      });
      const owner = await tx.user.findFirst({ where: { platformRole: "PLATFORM_OWNER" } });
      if (owner) {
        await tx.notification.create({
          data: {
            userId: owner.id,
            type: "MODERATION",
            title: `${community.name} solicitó marca blanca`,
            href: "/platform/white-label",
          },
        });
      }
    });
    revalidatePath("/", "layout");
    return "Solicitud enviada. La revisaremos pronto.";
  });
}

export async function createApiKey(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        name: z.string().trim().min(2, "Ponle un nombre a la clave.").max(60),
        scope: z.enum(["READ", "WRITE"]),
      })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "api.manage");
    const active = await prisma.apiKey.count({ where: { communityId: community.id, revokedAt: null } });
    if (active >= MAX_ACTIVE_KEYS) {
      throw new UserError(`Puedes tener hasta ${MAX_ACTIVE_KEYS} claves activas. Revoca una para crear otra.`);
    }
    const { key, keyHash, prefix } = generateApiKey();
    await prisma.$transaction(async (tx) => {
      const created = await tx.apiKey.create({
        data: { communityId: community.id, createdById: user.id, name: data.name, scope: data.scope, keyHash, prefix },
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "apikey.created",
        targetType: "ApiKey",
        targetId: created.id,
        metadata: { name: data.name, scope: data.scope },
      });
    });
    revalidatePath(`/community/${data.slug}/admin/api`);
    return { message: "Clave creada. Cópiala ahora: no volverá a mostrarse.", link: key };
  });
}

export async function revokeApiKey(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), keyId: z.string() }).parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "api.manage");
    const key = await prisma.apiKey.findFirst({ where: { id: data.keyId, communityId: community.id, revokedAt: null } });
    if (!key) throw new UserError("Esa clave ya no está activa.");
    await prisma.$transaction(async (tx) => {
      await tx.apiKey.update({ where: { id: key.id }, data: { revokedAt: new Date() } });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "apikey.revoked",
        targetType: "ApiKey",
        targetId: key.id,
        metadata: { name: key.name },
      });
    });
    revalidatePath(`/community/${data.slug}/admin/api`);
  });
}
