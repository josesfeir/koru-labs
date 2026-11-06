import { ApiError, apiRoute } from "@/src/lib/api/http";
import { serializeMember } from "@/src/lib/api/serializers";
import { prisma } from "@/src/lib/db";

export const GET = apiRoute<{ id: string }>("READ", async ({ community, params }) => {
  const member = await prisma.communityMember.findFirst({
    where: { id: params.id, communityId: community.id },
    include: {
      user: { select: { name: true, email: true } },
      badges: { include: { badge: { select: { name: true } } }, orderBy: { awardedAt: "desc" } },
    },
  });
  if (!member) throw new ApiError(404, "not_found", "Ese miembro no existe en esta comunidad.");
  return {
    data: {
      ...serializeMember(member),
      badges: member.badges.map((item) => ({ name: item.badge.name, awardedAt: item.awardedAt })),
    },
  };
});
