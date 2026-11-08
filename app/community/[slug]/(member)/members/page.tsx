import type { Metadata } from "next";
import Link from "next/link";

import { Avatar, EmptyState, LevelChip, PageHeading, Pager } from "@/src/components/ui";
import { requireMember } from "@/src/lib/auth/guards";
import { roleLabels } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { formatNumber } from "@/src/lib/format";

export const metadata: Metadata = { title: "Miembros" };

const PAGE_SIZE = 30;

export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { slug } = await params;
  const { q: rawQ, page: pageParam } = await searchParams;
  const q = rawQ?.trim().slice(0, 80) ?? "";
  const page = Math.max(1, Number(pageParam) || 1);
  const { community } = await requireMember(slug);
  const members = await prisma.communityMember.findMany({
    where: {
      communityId: community.id,
      status: "ACTIVE",
      ...(q ? { user: { name: { contains: q, mode: "insensitive" as const } } } : {}),
    },
    include: { user: { select: { name: true, image: true, bio: true } } },
    orderBy: [{ xp: "desc" }, { joinedAt: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
  });

  return (
    <main className="page community-page">
      <PageHeading title="Miembros" />
      <form className="row" style={{ marginBottom: 16, flexWrap: "nowrap" }} role="search">
        <input name="q" type="search" defaultValue={q} placeholder="Buscar por nombre" aria-label="Buscar miembros" />
        <button className="button button--quiet" type="submit">Buscar</button>
      </form>
      <div className="panel panel--flush">
        {members.length === 0 ? (
          <EmptyState title="No encontramos a nadie con ese nombre" />
        ) : (
          <div className="rank-list">
            {members.slice(0, PAGE_SIZE).map((member) => (
              <Link className="rank-row" style={{ gridTemplateColumns: "minmax(0,1fr) auto" }} href={`/community/${slug}/members/${member.id}`} key={member.id}>
                <span className="person">
                  <Avatar name={member.user.name} image={member.user.image} />
                  <span style={{ minWidth: 0 }}>
                    <strong>{member.user.name}</strong>
                    <small>{member.role === "MEMBER" ? member.user.bio ?? roleLabels.MEMBER : roleLabels[member.role]}</small>
                  </span>
                  <LevelChip level={member.level} />
                </span>
                <span className="muted small tabular">{formatNumber(member.xp)} XP</span>
              </Link>
            ))}
          </div>
        )}
      </div>
      <Pager basePath={`/community/${slug}/members`} page={page} hasNext={members.length > PAGE_SIZE} params={q ? { q } : undefined} />
    </main>
  );
}
