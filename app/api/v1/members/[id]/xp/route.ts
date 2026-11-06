import { z } from "zod";

import { ApiError, apiRoute, readJson } from "@/src/lib/api/http";
import { audit } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { adjustXp } from "@/src/lib/gamification/award";

const schema = z.object({
  points: z
    .number({ error: "points debe ser un número entero." })
    .int("points debe ser un número entero.")
    .min(-10000, "points debe estar entre -10000 y 10000.")
    .max(10000, "points debe estar entre -10000 y 10000.")
    .refine((value) => value !== 0, "points no puede ser 0."),
  note: z.string({ error: "note es obligatorio." }).trim().min(3, "note es obligatorio.").max(200),
});

export const POST = apiRoute<{ id: string }>("WRITE", async ({ community, key, request, params }) => {
  const body = schema.parse(await readJson(request));
  const member = await prisma.communityMember.findFirst({
    where: { id: params.id, communityId: community.id },
  });
  if (!member) throw new ApiError(404, "not_found", "Ese miembro no existe en esta comunidad.");

  await prisma.$transaction(async (tx) => {
    await adjustXp(tx, {
      communityId: community.id,
      slug: community.slug,
      memberId: member.id,
      points: body.points,
      note: body.note,
    });
    await audit(tx, {
      communityId: community.id,
      actorId: key.createdById,
      action: "member.xp_adjusted",
      targetType: "CommunityMember",
      targetId: member.id,
      metadata: { points: body.points, note: body.note, apiKey: key.prefix },
    });
  });

  const updated = await prisma.communityMember.findUniqueOrThrow({ where: { id: member.id } });
  return { data: { id: updated.id, xp: updated.xp, level: updated.level } };
});
