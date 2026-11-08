"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requirePermission } from "@/src/lib/auth/guards";
import { audit } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { slugify } from "@/src/lib/format";
import { levelThresholdsAreValid } from "@/src/lib/gamification/levels";
import { organizationTypes, paymentsEnabled } from "@/src/lib/organization";
import { checkbox, hexColor, optionalHttpsUrl, positiveInt } from "@/src/lib/validation";

const refresh = (slug: string) => revalidatePath(`/community/${slug}`, "layout");

export async function updateCommunity(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        name: z.string().trim().min(3, "El nombre necesita al menos 3 caracteres.").max(60),
        tagline: z.string().trim().max(120, "La frase admite hasta 120 caracteres."),
        description: z.string().trim().max(5000),
        rules: z.string().trim().max(5000),
        logoUrl: optionalHttpsUrl,
        coverUrl: optionalHttpsUrl,
        accentColor: hexColor,
        visibility: z.enum(["PUBLIC", "PRIVATE"]),
        joinPolicy: z.enum(["OPEN", "APPROVAL", "PAID"]),
        organizationType: z.enum(organizationTypes),
        legalName: z.string().trim().max(120, "El nombre legal admite hasta 120 caracteres."),
        website: optionalHttpsUrl,
        currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Usa un código de moneda de 3 letras."),
        timezone: z.string().trim().refine((value) => {
          try {
            new Intl.DateTimeFormat("en", { timeZone: value });
            return true;
          } catch {
            return false;
          }
        }, "Esa zona horaria no es válida."),
      })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "community.update");
    if (data.joinPolicy === "PAID" && !paymentsEnabled(data.organizationType)) {
      throw new UserError("Las instituciones no cobran acceso. Elige abierta o con aprobación.");
    }
    if (!paymentsEnabled(data.organizationType) && paymentsEnabled(community.organizationType)) {
      const active = await prisma.subscription.count({ where: { communityId: community.id, status: { in: ["ACTIVE", "PENDING"] } } });
      if (active > 0) {
        throw new UserError("Hay suscripciones activas. Cancélalas antes de convertir la comunidad en institución.");
      }
    }
    await prisma.$transaction(async (tx) => {
      await tx.community.update({
        where: { id: community.id },
        data: {
          name: data.name,
          tagline: data.tagline || null,
          description: data.description || null,
          rules: data.rules || null,
          logoUrl: data.logoUrl,
          coverUrl: data.coverUrl,
          accentColor: data.accentColor,
          visibility: data.visibility,
          joinPolicy: data.joinPolicy,
          organizationType: data.organizationType,
          legalName: data.legalName || null,
          website: data.website,
          // Cambiar la identidad legal invalida la verificación anterior.
          verifiedAt:
            data.organizationType === community.organizationType && (data.legalName || null) === community.legalName
              ? community.verifiedAt
              : null,
          currency: data.currency,
          timezone: data.timezone,
        },
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "community.updated",
        targetType: "Community",
        targetId: community.id,
      });
    });
    refresh(data.slug);
    return "Cambios guardados.";
  });
}

export async function createCategory(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        name: z.string().trim().min(2, "Escribe un nombre.").max(40),
        staffOnly: checkbox,
      })
      .parse(fields(formData));
    const { community } = await requirePermission(data.slug, "community.update");
    const categorySlug = slugify(data.name);
    const exists = await prisma.category.findFirst({ where: { communityId: community.id, slug: categorySlug } });
    if (exists) throw new UserError("Ya existe una categoría con ese nombre.");
    const position = await prisma.category.count({ where: { communityId: community.id } });
    await prisma.category.create({
      data: { communityId: community.id, name: data.name, slug: categorySlug, position, staffOnly: data.staffOnly },
    });
    refresh(data.slug);
  });
}

export async function deleteCategory(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), categoryId: z.string() }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "community.update");
    const categories = await prisma.category.findMany({
      where: { communityId: community.id },
      orderBy: { position: "asc" },
    });
    const target = categories.find((category) => category.id === data.categoryId);
    if (!target) throw new UserError("Esa categoría ya no existe.");
    const fallback = categories.find((category) => category.id !== target.id);
    if (!fallback) throw new UserError("La comunidad necesita al menos una categoría.");
    await prisma.$transaction([
      prisma.post.updateMany({ where: { categoryId: target.id }, data: { categoryId: fallback.id } }),
      prisma.category.delete({ where: { id: target.id } }),
    ]);
    refresh(data.slug);
    return `Las publicaciones pasaron a ${fallback.name}.`;
  });
}

export async function updateGamification(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const points = positiveInt("Usa números enteros entre 0 y 1000.", 1000);
    const data = z
      .object({
        slug: z.string(),
        enabled: checkbox,
        xpPost: points,
        xpComment: points,
        xpLikeReceived: points,
        xpLesson: points,
        xpCourse: points,
        xpQuiz: points,
        xpEvent: points,
        socialDailyCap: points,
      })
      .parse(fields(formData));
    const { slug, ...config } = data;
    const { community, user } = await requirePermission(slug, "gamification.manage");
    await prisma.$transaction(async (tx) => {
      await tx.gamificationConfig.update({ where: { communityId: community.id }, data: config });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "gamification.updated",
        targetType: "GamificationConfig",
        metadata: config,
      });
    });
    refresh(slug);
    return "Reglas actualizadas.";
  });
}

export async function updateLevels(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const slug = z.string().parse(formData.get("slug"));
    const { community, user } = await requirePermission(slug, "gamification.manage");
    const current = await prisma.level.findMany({ where: { communityId: community.id } });
    const next = current.map((level) => ({
      level: level.level,
      name: z
        .string()
        .trim()
        .min(2, "Cada nivel necesita un nombre.")
        .max(30)
        .parse(formData.get(`name-${level.level}`)),
      xpRequired: positiveInt("Usa XP enteros y positivos.", 10000000).parse(formData.get(`xp-${level.level}`)),
    }));
    if (!levelThresholdsAreValid(next)) {
      throw new UserError("El nivel 1 parte en 0 XP y cada nivel debe pedir más que el anterior.");
    }
    await prisma.$transaction(async (tx) => {
      for (const level of next) {
        await tx.level.update({
          where: { communityId_level: { communityId: community.id, level: level.level } },
          data: { name: level.name, xpRequired: level.xpRequired },
        });
      }
      // Recalcula a cada miembro según los nuevos umbrales.
      await tx.$executeRaw`
        UPDATE "CommunityMember" AS m
        SET "level" = COALESCE((
          SELECT MAX(l."level") FROM "Level" AS l
          WHERE l."communityId" = m."communityId" AND l."xpRequired" <= m."xp"
        ), 1)
        WHERE m."communityId" = ${community.id}`;
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "levels.updated",
        targetType: "Level",
      });
    });
    refresh(slug);
    return "Niveles actualizados.";
  });
}

const badgeSchema = z.object({
  slug: z.string(),
  name: z.string().trim().min(2, "Escribe un nombre.").max(40),
  description: z.string().trim().min(3, "Escribe una descripción.").max(140),
  icon: z.enum(["award", "message", "messages", "heart", "book", "graduation", "flame", "star"]),
  rule: z.enum(["POSTS", "COMMENTS", "LIKES_RECEIVED", "LESSONS_COMPLETED", "COURSES_COMPLETED", "STREAK_DAYS", "LEVEL", "MANUAL"]),
  threshold: positiveInt("La meta debe ser un número entero.", 1000000),
});

export async function createBadge(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const { slug, ...badge } = badgeSchema.parse(fields(formData));
    const { community } = await requirePermission(slug, "gamification.manage");
    await prisma.badge.create({ data: { ...badge, communityId: community.id } });
    refresh(slug);
    return "Insignia creada.";
  });
}

export async function toggleBadge(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), badgeId: z.string() }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "gamification.manage");
    const badge = await prisma.badge.findFirst({ where: { id: data.badgeId, communityId: community.id } });
    if (!badge) throw new UserError("Esa insignia ya no existe.");
    await prisma.badge.update({ where: { id: badge.id }, data: { active: !badge.active } });
    refresh(data.slug);
  });
}

export async function resolveReport(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), reportId: z.string(), decision: z.enum(["RESOLVED", "DISMISSED"]), hide: checkbox })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "moderation.manage");
    const report = await prisma.report.findFirst({ where: { id: data.reportId, communityId: community.id } });
    if (!report) throw new UserError("Ese reporte ya no existe.");
    await prisma.$transaction(async (tx) => {
      await tx.report.update({ where: { id: report.id }, data: { status: data.decision } });
      if (data.hide && report.postId) {
        await tx.post.update({ where: { id: report.postId }, data: { hiddenAt: new Date() } });
      }
      if (data.hide && report.commentId) {
        const comment = await tx.comment.update({ where: { id: report.commentId }, data: { hiddenAt: new Date() } });
        await tx.post.update({ where: { id: comment.postId }, data: { commentCount: { decrement: 1 } } });
      }
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: `report.${data.decision.toLowerCase()}`,
        targetType: "Report",
        targetId: report.id,
        metadata: { hidden: data.hide },
      });
    });
    refresh(data.slug);
  });
}
