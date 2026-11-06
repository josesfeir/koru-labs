import type { Metadata } from "next";
import Link from "next/link";

import { SiteHeader } from "@/src/components/site-header";
import { EmptyState, LevelChip, PageHeading } from "@/src/components/ui";
import { CommunityLogo } from "@/src/components/community-logo";
import { roleLabels } from "@/src/lib/auth/permissions";
import { requireUser } from "@/src/lib/auth/session";
import { prisma } from "@/src/lib/db";

export const metadata: Metadata = { title: "Mis comunidades" };

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const memberships = await prisma.communityMember.findMany({
    where: { userId: user.id, status: { in: ["ACTIVE", "PENDING"] }, community: { deletedAt: null } },
    include: { community: true },
    orderBy: { joinedAt: "desc" },
  });

  return (
    <>
      <SiteHeader />
      <main className="page">
        <PageHeading title="Mis comunidades">
          <Link className="button button--quiet" href="/discover">Descubrir</Link>
          <Link className="button button--primary" href="/new">Crear comunidad</Link>
        </PageHeading>
        {memberships.length === 0 ? (
          <div className="panel">
            <EmptyState
              title="Aún no perteneces a ninguna comunidad"
              action={<Link className="button button--primary" href="/discover">Explorar comunidades</Link>}
            >
              Únete a una comunidad que te interese o crea la tuya.
            </EmptyState>
          </div>
        ) : (
          <div className="card-grid">
            {memberships.map(({ community, ...member }) => (
              <Link className="community-card" href={`/community/${community.slug}`} key={member.id}>
                <div className="row">
                  <CommunityLogo community={community} />
                  <h2>{community.name}</h2>
                </div>
                <p>{community.tagline ?? "Sin descripción todavía."}</p>
                <div className="row small muted">
                  {member.status === "PENDING" ? (
                    <span className="tag">Solicitud pendiente</span>
                  ) : (
                    <>
                      <LevelChip level={member.level} />
                      <span>{member.xp} XP</span>
                      <span className="tag tag--copper">{roleLabels[member.role]}</span>
                    </>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
