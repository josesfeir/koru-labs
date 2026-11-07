import { cache } from "react";
import { notFound, redirect } from "next/navigation";

import { prisma } from "../db";
import { UserError } from "../action";
import { getActivePlanIds } from "../community";
import { can, isStaff, type Permission } from "./permissions";
import { getCurrentUser, requireUser } from "./session";

export const getCommunity = cache(async (slug: string) => {
  return prisma.community.findFirst({
    where: { slug, deletedAt: null, suspendedAt: null },
    include: { whiteLabel: true, metaPixel: { select: { enabled: true } } },
  });
});

export async function requireCommunity(slug: string) {
  const community = await getCommunity(slug);
  if (!community) notFound();
  return community;
}

export const getMembership = cache(async (communityId: string) => {
  const user = await getCurrentUser();
  if (!user) return null;
  return prisma.communityMember.findUnique({
    where: { communityId_userId: { communityId, userId: user.id } },
  });
});

/**
 * Único punto de entrada al contexto de una comunidad. Cada página y cada
 * acción lo llama: el layout no basta, porque no se reejecuta al navegar.
 */
export async function requireMember(slug: string) {
  const community = await requireCommunity(slug);
  const user = await requireUser(`/community/${slug}`);
  const member = await getMembership(community.id);
  if (!member || member.status !== "ACTIVE") redirect(`/community/${slug}/about`);
  if (community.joinPolicy === "PAID" && !isStaff(member.role)) {
    const plans = await getActivePlanIds(member.id);
    if (plans.length === 0) redirect(`/community/${slug}/about`);
  }
  return { community, user, member };
}

export async function requirePermission(slug: string, permission: Permission) {
  const context = await requireMember(slug);
  if (!can(context.member.role, permission)) {
    throw new UserError("No tienes permiso para hacer esto.");
  }
  return context;
}

/** Variante para páginas: lleva fuera del panel en vez de lanzar un error. */
export async function requirePagePermission(slug: string, permission: Permission) {
  const context = await requireMember(slug);
  if (!can(context.member.role, permission)) redirect(`/community/${slug}`);
  return context;
}
