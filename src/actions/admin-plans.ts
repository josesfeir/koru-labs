"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requirePermission } from "@/src/lib/auth/guards";
import { audit } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { paymentsEnabled } from "@/src/lib/organization";

/** Las instituciones no venden acceso: ninguna acción de planes corre para ellas. */
async function billingContext(slug: string) {
  const context = await requirePermission(slug, "billing.manage");
  if (!paymentsEnabled(context.community.organizationType)) {
    throw new UserError("Las instituciones no tienen planes de pago.");
  }
  return context;
}

const refresh = (slug: string) => revalidatePath(`/community/${slug}`, "layout");

function periodEnd(interval: string, from: Date) {
  const end = new Date(from);
  if (interval === "MONTHLY") end.setMonth(end.getMonth() + 1);
  else if (interval === "QUARTERLY") end.setMonth(end.getMonth() + 3);
  else if (interval === "YEARLY") end.setFullYear(end.getFullYear() + 1);
  else return null;
  return end;
}

export async function createPlan(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        name: z.string().trim().min(2, "Escribe un nombre.").max(60),
        description: z.string().trim().max(500),
        amount: z.coerce.number({ error: "Escribe un precio." }).positive("El precio debe ser mayor a 0.").max(1e12),
        interval: z.enum(["MONTHLY", "QUARTERLY", "YEARLY", "ONE_TIME"]),
      })
      .parse(fields(formData));
    const { community, user } = await billingContext(data.slug);
    await prisma.$transaction(async (tx) => {
      const plan = await tx.plan.create({
        data: {
          communityId: community.id,
          name: data.name,
          description: data.description || null,
          amount: data.amount,
          currency: community.currency,
          interval: data.interval,
        },
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "plan.created",
        targetType: "Plan",
        targetId: plan.id,
      });
    });
    refresh(data.slug);
    return "Plan creado.";
  });
}

export async function togglePlan(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), planId: z.string() }).parse(fields(formData));
    const { community } = await billingContext(data.slug);
    const plan = await prisma.plan.findFirst({ where: { id: data.planId, communityId: community.id } });
    if (!plan) throw new UserError("Ese plan ya no existe.");
    await prisma.plan.update({ where: { id: plan.id }, data: { active: !plan.active } });
    refresh(data.slug);
  });
}

/** Acceso manual mientras la pasarela esté pendiente. No registra pagos: no hubo cobro verificado. */
export async function reviewSubscription(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), subscriptionId: z.string(), decision: z.enum(["activate", "cancel"]) })
      .parse(fields(formData));
    const { community, user } = await billingContext(data.slug);
    const subscription = await prisma.subscription.findFirst({
      where: { id: data.subscriptionId, communityId: community.id },
      include: { plan: true, member: true },
    });
    if (!subscription) throw new UserError("Esa suscripción ya no existe.");
    const now = new Date();
    const activate = data.decision === "activate";

    await prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: subscription.id },
        data: activate
          ? {
              status: "ACTIVE",
              provider: "MANUAL",
              currentPeriodStart: now,
              currentPeriodEnd: periodEnd(subscription.plan.interval, now),
            }
          : { status: "CANCELLED", cancelledAt: now },
      });
      if (activate && subscription.member.status !== "ACTIVE") {
        await tx.communityMember.update({
          where: { id: subscription.memberId },
          data: { status: "ACTIVE", joinedAt: now },
        });
      }
      await tx.notification.create({
        data: {
          userId: subscription.member.userId,
          communityId: community.id,
          type: "MEMBERSHIP",
          title: activate
            ? `Tu plan ${subscription.plan.name} está activo`
            : `Tu plan ${subscription.plan.name} fue cancelado`,
          href: `/community/${community.slug}/about`,
        },
      });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: activate ? "subscription.activated_manually" : "subscription.cancelled",
        targetType: "Subscription",
        targetId: subscription.id,
      });
    });
    refresh(data.slug);
  });
}
