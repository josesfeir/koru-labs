import type { Metadata } from "next";
import Link from "next/link";

import { CommunityLogo } from "@/src/components/community-logo";
import { SiteHeader } from "@/src/components/site-header";
import { EmptyState, PageHeading } from "@/src/components/ui";
import { prisma } from "@/src/lib/db";

export const metadata: Metadata = { title: "Descubrir comunidades" };
export const dynamic = "force-dynamic";

const policyLabels = { OPEN: "Abierta", APPROVAL: "Con aprobación", PAID: "De pago" } as const;

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q?.trim().slice(0, 80) ?? "";
  const communities = await prisma.community.findMany({
    where: {
      visibility: "PUBLIC",
      deletedAt: null,
      ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
    },
    include: { _count: { select: { members: { where: { status: "ACTIVE" } } } } },
    orderBy: { createdAt: "desc" },
    take: 48,
  });

  return (
    <>
      <SiteHeader />
      <main className="page">
        <PageHeading title="Descubrir comunidades" description="Encuentra un lugar para aprender y crecer con otras personas." />
        <form className="row" style={{ marginBottom: 20, flexWrap: "nowrap" }} role="search">
          <input name="q" type="search" defaultValue={q} placeholder="Buscar por nombre" aria-label="Buscar comunidades" />
          <button className="button button--quiet" type="submit">Buscar</button>
        </form>
        {communities.length === 0 ? (
          <div className="panel">
            <EmptyState
              title={q ? "No encontramos comunidades con ese nombre" : "Todavía no hay comunidades públicas"}
              action={<Link className="button button--primary" href="/new">Crear la primera</Link>}
            />
          </div>
        ) : (
          <div className="card-grid">
            {communities.map((community) => (
              <Link className="community-card" href={`/community/${community.slug}/about`} key={community.id}>
                <div className="row">
                  <CommunityLogo community={community} />
                  <h2>{community.name}</h2>
                </div>
                <p>{community.tagline ?? "Sin descripción todavía."}</p>
                <div className="row small muted">
                  <span>{community._count.members} {community._count.members === 1 ? "miembro" : "miembros"}</span>
                  <span className="tag">{policyLabels[community.joinPolicy]}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
