import { apiRoute } from "@/src/lib/api/http";
import { prisma } from "@/src/lib/db";

export const GET = apiRoute("READ", async ({ community }) => {
  const memberCount = await prisma.communityMember.count({
    where: { communityId: community.id, status: "ACTIVE" },
  });
  return {
    data: {
      id: community.id,
      name: community.name,
      slug: community.slug,
      tagline: community.tagline,
      organizationType: community.organizationType,
      verified: community.verifiedAt !== null,
      currency: community.currency,
      timezone: community.timezone,
      memberCount,
    },
  };
});
