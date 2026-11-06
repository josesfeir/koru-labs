import { z } from "zod";

import { apiRoute, paginated, parsePagination } from "@/src/lib/api/http";
import { serializeMember } from "@/src/lib/api/serializers";
import { prisma } from "@/src/lib/db";

export const GET = apiRoute("READ", async ({ community, url }) => {
  const pagination = parsePagination(url);
  const status = z
    .enum(["PENDING", "ACTIVE", "SUSPENDED", "LEFT"], { error: "El estado no es válido." })
    .parse(url.searchParams.get("status") ?? "ACTIVE");
  const members = await prisma.communityMember.findMany({
    where: { communityId: community.id, status },
    include: { user: { select: { name: true, email: true } } },
    orderBy: [{ joinedAt: "desc" }, { id: "asc" }],
    skip: pagination.skip,
    take: pagination.limit + 1,
  });
  const page = paginated(members, pagination);
  return { ...page, data: page.data.map(serializeMember) };
});
