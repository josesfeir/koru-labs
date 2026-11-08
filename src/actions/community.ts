"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { provisionCommunity } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { slugify } from "@/src/lib/format";
import { countryByCode, countryCodes } from "@/src/lib/countries";
import { institutionTypes, paymentsEnabled } from "@/src/lib/organization";
import { optionalHttpsUrl } from "@/src/lib/validation";
import { communityTarget, track } from "@/src/lib/meta/capi";
import { rateLimit } from "@/src/lib/rate-limit";
import { getMembership, requireCommunity } from "@/src/lib/auth/guards";
import { requireUser } from "@/src/lib/auth/session";
import { hashToken } from "@/src/lib/auth/tokens";

export async function createCommunity(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    const base = z.object({
      name: z.string().trim().min(3, "El nombre necesita al menos 3 caracteres.").max(60),
      tagline: z.string().trim().max(120, "La frase admite hasta 120 caracteres."),
      visibility: z.enum(["PUBLIC", "PRIVATE"]),
      joinPolicy: z.enum(["OPEN", "APPROVAL", "PAID"]),
      countryCode: z.enum(countryCodes, { error: "Elige un país de la lista." }),
    });
    const data = z
      .discriminatedUnion("kind", [
        base.extend({
          kind: z.literal("creator"),
          organizationType: z.literal("CREATOR").default("CREATOR"),
          legalName: z.literal("").default(""),
          website: z.literal("").default("").transform(() => null),
        }),
        base.extend({
          kind: z.literal("institution"),
          organizationType: z.enum(institutionTypes, { error: "Elige el tipo de institución." }),
          legalName: z.string().trim().min(2, "Escribe el nombre legal de la institución.").max(120),
          website: optionalHttpsUrl,
        }),
      ])
      .parse(fields(formData));
    if (data.joinPolicy === "PAID" && !paymentsEnabled(data.organizationType)) {
      throw new UserError("Las instituciones no cobran acceso. Elige abierta o con aprobación.");
    }
    const country = countryByCode(data.countryCode)!;
    await rateLimit(`create-community:${user.id}`, 5, 3600);

    const slugBase = slugify(data.name) || "comunidad";

    let slug = slugBase;
    for (let i = 2; await prisma.community.findUnique({ where: { slug } }); i += 1) slug = `${slugBase}-${i}`;

    await prisma.$transaction(async (tx) => {
      const community = await tx.community.create({
        data: {
          name: data.name,
          slug,
          tagline: data.tagline || null,
          visibility: data.visibility,
          joinPolicy: data.joinPolicy,
          organizationType: data.organizationType,
          legalName: data.legalName || null,
          website: data.website,
          countryCode: country.code,
          currency: country.currency,
          timezone: country.timezone,
          locale: country.locale,
        },
      });
      await tx.communityMember.create({
        data: { communityId: community.id, userId: user.id, role: "OWNER" },
      });
      await provisionCommunity(tx, community.id, country.code);
      // Quien se registró como estudiante y crea una comunidad pasa a ser creador o institución.
      if (user.accountType === "STUDENT") {
        await tx.user.update({
          where: { id: user.id },
          data: { accountType: data.kind === "institution" ? "INSTITUTION" : "CREATOR" },
        });
      }
    });
    redirect(`/community/${slug}/admin`);
  });
}

async function notifyOwner(communityId: string, title: string, href: string) {
  const owner = await prisma.communityMember.findFirst({ where: { communityId, role: "OWNER" } });
  if (owner) {
    await prisma.notification.create({
      data: { userId: owner.userId, communityId, type: "MEMBERSHIP", title, href },
    });
  }
}

export async function joinCommunity(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const slug = z.string().parse(formData.get("slug"));
    const community = await requireCommunity(slug);
    const user = await requireUser(`/community/${slug}/about`);
    const existing = await getMembership(community.id);
    if (existing?.status === "SUSPENDED") {
      throw new UserError("Tu acceso a esta comunidad está suspendido.");
    }
    if (existing?.status === "ACTIVE") redirect(`/community/${slug}`);
    if (community.joinPolicy === "PAID") {
      throw new UserError("Esta comunidad requiere elegir un plan.");
    }
    const status = community.joinPolicy === "OPEN" ? "ACTIVE" : "PENDING";
    await prisma.communityMember.upsert({
      where: { communityId_userId: { communityId: community.id, userId: user.id } },
      create: { communityId: community.id, userId: user.id, status },
      update: { status, role: "MEMBER", joinedAt: new Date() },
    });
    await track([await communityTarget(community.id)], {
      name: "Lead",
      path: `/community/${slug}/about`,
      user,
      data: { content_name: community.name, content_category: "community" },
    });
    revalidatePath(`/community/${slug}`, "layout");
    if (status === "ACTIVE") redirect(`/community/${slug}`);
    await notifyOwner(community.id, `${user.name} pidió unirse`, `/community/${slug}/admin/members?status=PENDING`);
    return "Solicitud enviada. Te avisaremos cuando la aprueben.";
  });
}

/** Sin pasarela, el plan queda como solicitud que el dueño activa a mano. */
export async function requestPlan(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const { slug, planId } = z.object({ slug: z.string(), planId: z.string() }).parse(fields(formData));
    const community = await requireCommunity(slug);
    const user = await requireUser(`/community/${slug}/about`);
    if (!paymentsEnabled(community.organizationType)) throw new UserError("Esta institución no vende planes.");
    const plan = await prisma.plan.findFirst({ where: { id: planId, communityId: community.id, active: true } });
    if (!plan) throw new UserError("Ese plan ya no está disponible.");
    const existing = await getMembership(community.id);
    if (existing?.status === "SUSPENDED") throw new UserError("Tu acceso a esta comunidad está suspendido.");

    await prisma.$transaction(async (tx) => {
      const member = await tx.communityMember.upsert({
        where: { communityId_userId: { communityId: community.id, userId: user.id } },
        create: { communityId: community.id, userId: user.id, status: "PENDING" },
        update: existing?.status === "ACTIVE" ? {} : { status: "PENDING", role: "MEMBER" },
      });
      const open = await tx.subscription.findFirst({
        where: { memberId: member.id, planId: plan.id, status: { in: ["PENDING", "ACTIVE"] } },
      });
      if (open) throw new UserError("Ya tienes una solicitud o suscripción para este plan.");
      await tx.subscription.create({
        data: {
          communityId: community.id,
          memberId: member.id,
          planId: plan.id,
          amount: plan.amount,
          currency: plan.currency,
        },
      });
    });
    await track([await communityTarget(community.id)], {
      name: "InitiateCheckout",
      path: `/community/${slug}/about`,
      user,
      data: { value: Number(plan.amount), currency: plan.currency, content_name: plan.name, content_ids: [plan.id] },
    });
    await notifyOwner(community.id, `${user.name} solicitó el plan ${plan.name}`, `/community/${slug}/admin/plans`);
    revalidatePath(`/community/${slug}`, "layout");
    return "Solicitud enviada. El equipo de la comunidad activará tu acceso.";
  });
}

export async function leaveCommunity(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const slug = z.string().parse(formData.get("slug"));
    const community = await requireCommunity(slug);
    await requireUser();
    const member = await getMembership(community.id);
    if (!member) return;
    if (member.role === "OWNER") {
      throw new UserError("Transfiere la comunidad antes de salir.");
    }
    await prisma.communityMember.update({
      where: { id: member.id },
      data: { status: "LEFT", role: "MEMBER" },
    });
    revalidatePath("/", "layout");
    redirect("/dashboard");
  });
}

export async function acceptInvitation(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const token = z.string().min(10).parse(formData.get("token"));
    const user = await requireUser(`/invite/${token}`);
    const invitation = await prisma.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { community: true },
    });
    if (
      !invitation ||
      invitation.acceptedAt ||
      invitation.revokedAt ||
      invitation.expiresAt < new Date() ||
      invitation.community.deletedAt
    ) {
      throw new UserError("Esta invitación ya no es válida.");
    }
    if (invitation.email !== user.email) {
      throw new UserError(`Esta invitación es para ${invitation.email}. Entra con esa cuenta.`);
    }
    await prisma.$transaction([
      prisma.communityMember.upsert({
        where: { communityId_userId: { communityId: invitation.communityId, userId: user.id } },
        create: { communityId: invitation.communityId, userId: user.id, role: invitation.role },
        update: { role: invitation.role, status: "ACTIVE" },
      }),
      prisma.invitation.update({ where: { id: invitation.id }, data: { acceptedAt: new Date() } }),
    ]);
    redirect(`/community/${invitation.community.slug}`);
  });
}
