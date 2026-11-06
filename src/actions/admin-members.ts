"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requirePermission } from "@/src/lib/auth/guards";
import { canAssignRole, communityRoles, outranks } from "@/src/lib/auth/permissions";
import { verifyPassword } from "@/src/lib/auth/password";
import { createToken, hashToken } from "@/src/lib/auth/tokens";
import { audit } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { appUrl, sendEmail } from "@/src/lib/email";
import { adjustXp } from "@/src/lib/gamification/award";

const refresh = (slug: string) => revalidatePath(`/community/${slug}`, "layout");

async function loadTarget(communityId: string, memberId: string) {
  const target = await prisma.communityMember.findFirst({
    where: { id: memberId, communityId },
    include: { user: { select: { name: true } } },
  });
  if (!target) throw new UserError("Esa persona ya no está en la comunidad.");
  return target;
}

export async function reviewMember(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), memberId: z.string(), decision: z.enum(["approve", "reject"]) })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "members.invite");
    const target = await loadTarget(community.id, data.memberId);
    if (target.status !== "PENDING") throw new UserError("Esta solicitud ya fue revisada.");
    const approved = data.decision === "approve";

    await prisma.$transaction(async (tx) => {
      await tx.communityMember.update({
        where: { id: target.id },
        data: { status: approved ? "ACTIVE" : "LEFT", joinedAt: approved ? new Date() : undefined },
      });
      await tx.notification.create({
        data: {
          userId: target.userId,
          communityId: community.id,
          type: "MEMBERSHIP",
          title: approved
            ? `Ya eres parte de ${community.name}`
            : `Tu solicitud a ${community.name} no fue aprobada`,
          href: approved ? `/community/${community.slug}` : `/community/${community.slug}/about`,
        },
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: approved ? "member.approved" : "member.rejected",
        targetType: "CommunityMember",
        targetId: target.id,
      });
    });
    refresh(data.slug);
  });
}

export async function setMemberRole(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), memberId: z.string(), role: z.enum(communityRoles) })
      .parse(fields(formData));
    const { community, member, user } = await requirePermission(data.slug, "members.manage_roles");
    const target = await loadTarget(community.id, data.memberId);
    if (!outranks(member.role, target.role) || !canAssignRole(member.role, data.role)) {
      throw new UserError("Solo puedes gestionar roles inferiores al tuyo.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.communityMember.update({ where: { id: target.id }, data: { role: data.role } });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "member.role_changed",
        targetType: "CommunityMember",
        targetId: target.id,
        metadata: { from: target.role, to: data.role },
      });
    });
    refresh(data.slug);
    return "Rol actualizado.";
  });
}

export async function setMemberStatus(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), memberId: z.string(), status: z.enum(["ACTIVE", "SUSPENDED", "LEFT"]) })
      .parse(fields(formData));
    const { community, member, user } = await requirePermission(data.slug, "members.suspend");
    const target = await loadTarget(community.id, data.memberId);
    if (!outranks(member.role, target.role)) {
      throw new UserError("Solo puedes gestionar personas con un rol inferior al tuyo.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.communityMember.update({ where: { id: target.id }, data: { status: data.status } });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: `member.status.${data.status.toLowerCase()}`,
        targetType: "CommunityMember",
        targetId: target.id,
      });
    });
    refresh(data.slug);
  });
}

export async function adjustMemberXp(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        memberId: z.string(),
        points: z.coerce
          .number({ error: "Escribe un número." })
          .int("Usa un número entero.")
          .min(-10000)
          .max(10000)
          .refine((value) => value !== 0, "El ajuste no puede ser cero."),
        note: z.string().trim().min(3, "Explica el motivo del ajuste.").max(200),
      })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "gamification.manage");
    const target = await loadTarget(community.id, data.memberId);
    await prisma.$transaction(async (tx) => {
      await adjustXp(tx, {
        communityId: community.id,
        slug: community.slug,
        memberId: target.id,
        points: data.points,
        note: data.note,
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "member.xp_adjusted",
        targetType: "CommunityMember",
        targetId: target.id,
        metadata: { points: data.points, note: data.note },
      });
    });
    refresh(data.slug);
    return "XP ajustado.";
  });
}

export async function grantBadge(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), memberId: z.string(), badgeId: z.string().min(1, "Elige una insignia.") })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "gamification.manage");
    const target = await loadTarget(community.id, data.memberId);
    const badge = await prisma.badge.findFirst({ where: { id: data.badgeId, communityId: community.id } });
    if (!badge) throw new UserError("Esa insignia ya no existe.");
    await prisma.$transaction(async (tx) => {
      await tx.memberBadge.createMany({ data: { memberId: target.id, badgeId: badge.id }, skipDuplicates: true });
      await tx.notification.create({
        data: {
          userId: target.userId,
          communityId: community.id,
          type: "BADGE",
          title: `Recibiste la insignia ${badge.name}`,
          href: `/community/${community.slug}/members/${target.id}`,
        },
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "badge.granted",
        targetType: "CommunityMember",
        targetId: target.id,
        metadata: { badge: badge.name },
      });
    });
    refresh(data.slug);
    return "Insignia entregada.";
  });
}

export async function inviteMember(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        email: z.email("Escribe un correo válido.").trim().toLowerCase(),
        role: z.enum(communityRoles),
      })
      .parse(fields(formData));
    const { community, member, user } = await requirePermission(data.slug, "members.invite");
    if (!canAssignRole(member.role, data.role) && data.role !== "MEMBER") {
      throw new UserError("Solo puedes invitar con roles inferiores al tuyo.");
    }
    if (data.role === "OWNER") throw new UserError("La propiedad solo cambia por transferencia.");

    const token = createToken();
    await prisma.$transaction(async (tx) => {
      await tx.invitation.updateMany({
        where: { communityId: community.id, email: data.email, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.invitation.create({
        data: {
          communityId: community.id,
          email: data.email,
          role: data.role,
          tokenHash: hashToken(token),
          invitedById: user.id,
          expiresAt: new Date(Date.now() + 14 * 86_400_000),
        },
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "invitation.created",
        targetType: "Invitation",
        metadata: { email: data.email, role: data.role },
      });
    });

    const link = appUrl(`/invite/${token}`);
    const sent = await sendEmail(
      data.email,
      `Te invitaron a ${community.name} en Koru Hub`,
      `${user.name} te invitó a ${community.name}. Acepta aquí (vence en 14 días):\n\n${link}`,
    );
    refresh(data.slug);
    return {
      message: sent ? `Invitación enviada a ${data.email}.` : "Invitación creada. Copia el enlace y compártelo:",
      link: sent ? undefined : link,
    };
  });
}

export async function revokeInvitation(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), invitationId: z.string() }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "members.invite");
    await prisma.invitation.updateMany({
      where: { id: data.invitationId, communityId: community.id, acceptedAt: null },
      data: { revokedAt: new Date() },
    });
    refresh(data.slug);
  });
}

async function confirmPassword(userId: string, password: string) {
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(password, owner.passwordHash))) {
    throw new UserError("La contraseña no es correcta.");
  }
}

export async function transferCommunity(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        memberId: z.string().min(1, "Elige a la nueva persona dueña."),
        password: z.string().min(1, "Confirma tu contraseña."),
      })
      .parse(fields(formData));
    const { community, member, user } = await requirePermission(data.slug, "community.transfer");
    await confirmPassword(user.id, data.password);
    const target = await loadTarget(community.id, data.memberId);
    if (target.id === member.id || target.status !== "ACTIVE") {
      throw new UserError("Elige a una persona activa de la comunidad.");
    }
    await prisma.$transaction(async (tx) => {
      // Primero se libera el índice único de dueño.
      await tx.communityMember.update({ where: { id: member.id }, data: { role: "ADMIN" } });
      await tx.communityMember.update({ where: { id: target.id }, data: { role: "OWNER" } });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "community.transferred",
        targetType: "CommunityMember",
        targetId: target.id,
      });
    });
    refresh(data.slug);
    redirect(`/community/${data.slug}`);
  });
}

export async function deleteCommunity(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), confirm: z.string(), password: z.string().min(1, "Confirma tu contraseña.") })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "community.delete");
    if (data.confirm !== community.slug) throw new UserError(`Escribe ${community.slug} para confirmar.`);
    await confirmPassword(user.id, data.password);
    await prisma.$transaction(async (tx) => {
      await tx.community.update({ where: { id: community.id }, data: { deletedAt: new Date() } });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "community.deleted",
        targetType: "Community",
        targetId: community.id,
      });
    });
    revalidatePath("/", "layout");
    redirect("/dashboard");
  });
}
