"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { run, type ActionResult } from "@/src/lib/action";
import { requireMember } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { registerVisit } from "@/src/lib/gamification/award";

/** Primera entrada del día: suma a la racha y revisa los logros. */
export async function visitCommunity(slug: string): Promise<ActionResult> {
  return run(async () => {
    const { community, member } = await requireMember(z.string().parse(slug));
    await prisma.$transaction((tx) =>
      registerVisit(tx, {
        communityId: community.id,
        slug: community.slug,
        memberId: member.id,
        timezone: community.timezone,
      }),
    );
    revalidatePath(`/community/${community.slug}`, "layout");
  });
}

/** La persona ya vio la celebración de esta máscara. */
export async function markMaskSeen(slug: string, mask: string): Promise<ActionResult> {
  return run(async () => {
    const { member } = await requireMember(z.string().parse(slug));
    await prisma.memberMask.updateMany({
      where: { memberId: member.id, mask: z.string().max(40).parse(mask), seenAt: null },
      data: { seenAt: new Date() },
    });
  });
}
