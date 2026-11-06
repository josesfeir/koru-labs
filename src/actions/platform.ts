"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requirePlatformOwner } from "@/src/lib/auth/platform";
import { audit } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";

async function notifyCommunityOwner(communityId: string, slug: string, title: string, path: string) {
  const owner = await prisma.communityMember.findFirst({ where: { communityId, role: "OWNER" } });
  if (owner) {
    await prisma.notification.create({
      data: { userId: owner.userId, communityId, type: "MEMBERSHIP", title, href: `/community/${slug}${path}` },
    });
  }
}

export async function reviewWhiteLabel(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        configId: z.string(),
        decision: z.enum(["APPROVED", "REJECTED", "REVOKED"]),
        note: z.string().trim().max(500).optional(),
      })
      .parse(fields(formData));
    const user = await requirePlatformOwner();
    const config = await prisma.whiteLabelConfig.findUnique({
      where: { id: data.configId },
      include: { community: true },
    });
    if (!config) throw new UserError("Esa solicitud ya no existe.");
    if (data.decision === "REVOKED" && config.status !== "APPROVED") {
      throw new UserError("Solo se puede revocar una marca blanca aprobada.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.whiteLabelConfig.update({
        where: { id: config.id },
        data: {
          status: data.decision,
          reviewNote: data.note || null,
          reviewedById: user.id,
          reviewedAt: new Date(),
        },
      });
      await audit(tx, {
        communityId: config.communityId,
        actorId: user.id,
        action: `whitelabel.${data.decision.toLowerCase()}`,
        targetType: "WhiteLabelConfig",
        targetId: config.id,
      });
    });
    const titles = {
      APPROVED: "Tu marca blanca fue aprobada",
      REJECTED: "Tu solicitud de marca blanca fue rechazada",
      REVOKED: "Tu marca blanca fue revocada",
    };
    await notifyCommunityOwner(config.communityId, config.community.slug, titles[data.decision], "/admin/white-label");
    revalidatePath("/", "layout");
  });
}

export async function setCommunityVerified(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ communityId: z.string(), verified: z.enum(["yes", "no"]) }).parse(fields(formData));
    const user = await requirePlatformOwner();
    const verified = data.verified === "yes";
    const community = await prisma.$transaction(async (tx) => {
      const updated = await tx.community.update({
        where: { id: data.communityId },
        data: { verifiedAt: verified ? new Date() : null },
      });
      await audit(tx, {
        communityId: updated.id,
        actorId: user.id,
        action: verified ? "community.verified" : "community.unverified",
        targetType: "Community",
        targetId: updated.id,
      });
      return updated;
    });
    if (verified) {
      await notifyCommunityOwner(community.id, community.slug, `${community.name} ya está verificada`, "/about");
    }
    revalidatePath("/", "layout");
  });
}

export async function setCommunitySuspended(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ communityId: z.string(), suspended: z.enum(["yes", "no"]) }).parse(fields(formData));
    const user = await requirePlatformOwner();
    const suspended = data.suspended === "yes";
    await prisma.$transaction(async (tx) => {
      await tx.community.update({
        where: { id: data.communityId },
        data: { suspendedAt: suspended ? new Date() : null },
      });
      await audit(tx, {
        communityId: data.communityId,
        actorId: user.id,
        action: suspended ? "community.suspended" : "community.reactivated",
        targetType: "Community",
        targetId: data.communityId,
      });
    });
    revalidatePath("/", "layout");
  });
}

export async function setUserSuspended(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ userId: z.string(), suspended: z.enum(["yes", "no"]) }).parse(fields(formData));
    const actor = await requirePlatformOwner();
    const target = await prisma.user.findUnique({ where: { id: data.userId } });
    if (!target) throw new UserError("Esa cuenta ya no existe.");
    if (target.id === actor.id || target.platformRole === "PLATFORM_OWNER") {
      throw new UserError("La cuenta dueña de la plataforma no se puede suspender.");
    }
    const suspended = data.suspended === "yes";
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: target.id }, data: { suspendedAt: suspended ? new Date() : null } });
      if (suspended) await tx.session.deleteMany({ where: { userId: target.id } });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: suspended ? "user.suspended" : "user.reactivated",
          targetType: "User",
          targetId: target.id,
        },
      });
    });
    revalidatePath("/platform/users");
  });
}
