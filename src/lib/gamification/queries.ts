import { prisma } from "../db";

export type LeaderboardWindow = "7d" | "30d" | "all";

export async function getLeaderboard(communityId: string, window: LeaderboardWindow, take = 50) {
  const select = {
    id: true,
    xp: true,
    level: true,
    user: { select: { name: true, image: true } },
  } as const;

  if (window === "all") {
    const members = await prisma.communityMember.findMany({
      where: { communityId, status: "ACTIVE" },
      orderBy: [{ xp: "desc" }, { joinedAt: "asc" }],
      take,
      select,
    });
    return members.map((member) => ({ ...member, points: member.xp }));
  }

  const days = window === "7d" ? 7 : 30;
  const since = new Date(Date.now() - days * 86_400_000);
  const totals = await prisma.xpEvent.groupBy({
    by: ["memberId"],
    where: { communityId, createdAt: { gte: since }, member: { status: "ACTIVE" } },
    _sum: { points: true },
    orderBy: { _sum: { points: "desc" } },
    take,
  });
  const members = await prisma.communityMember.findMany({
    where: { id: { in: totals.map((row) => row.memberId) } },
    select,
  });
  const byId = new Map(members.map((member) => [member.id, member]));
  return totals.flatMap((row) => {
    const member = byId.get(row.memberId);
    const points = row._sum.points ?? 0;
    return member && points > 0 ? [{ ...member, points }] : [];
  });
}
