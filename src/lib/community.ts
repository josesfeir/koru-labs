import type { Prisma } from "@/src/generated/prisma/client";

import { prisma } from "./db";
import { isSubscriptionActive } from "./access";

export { provisionCommunity } from "./community-setup";

export async function getActivePlanIds(memberId: string) {
  const subscriptions = await prisma.subscription.findMany({
    where: { memberId, status: "ACTIVE" },
    select: { planId: true, status: true, currentPeriodEnd: true },
  });
  return subscriptions.filter((s) => isSubscriptionActive(s)).map((s) => s.planId);
}

export async function audit(
  tx: Prisma.TransactionClient,
  entry: {
    communityId: string;
    actorId: string;
    action: string;
    targetType: string;
    targetId?: string;
    metadata?: Prisma.InputJsonValue;
  },
) {
  await tx.auditLog.create({ data: entry });
}
