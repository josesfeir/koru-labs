import { apiRoute, paginated, parsePagination } from "@/src/lib/api/http";
import { prisma } from "@/src/lib/db";

export const GET = apiRoute("READ", async ({ community, url }) => {
  const pagination = parsePagination(url);
  const events = await prisma.event.findMany({
    where: { communityId: community.id, startsAt: { gte: new Date() } },
    include: { _count: { select: { rsvps: true } } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    skip: pagination.skip,
    take: pagination.limit + 1,
  });
  const page = paginated(events, pagination);
  return {
    ...page,
    data: page.data.map((event) => ({
      id: event.id,
      title: event.title,
      description: event.description,
      location: event.location,
      startsAt: event.startsAt,
      attendeeCount: event._count.rsvps,
    })),
  };
});
