import type { Metadata } from "next";
import Link from "next/link";

import { CommunityLogo } from "@/src/components/community-logo";
import { PlatformPixel } from "@/src/components/pixels";
import { SiteHeader } from "@/src/components/site-header";
import { EmptyState, PageHeading } from "@/src/components/ui";
import { prisma } from "@/src/lib/db";
import { isInstitution, organizationLabels, organizationTypes } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Descubrir comunidades" };
export const dynamic = "force-dynamic";

const typeFilters = [
  ["", "Todas"],
  ["CREATOR", "Creadores"],
  ["TRAINING_INSTITUTE", "Institutos"],
  ["UNIVERSITY", "Universidades"],
  ["COMPANY", "Empresas"],
] as const;

const policyLabels = { OPEN: "Abierta", APPROVAL: "Con aprobación", PAID: "De pago" } as const;

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ q?: string; type?: string }> }) {
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 80) ?? "";
  const type = organizationTypes.find((value) => value === query.type);
  const communities = await prisma.community.findMany({
    where: {
      visibility: "PUBLIC",
      deletedAt: null,
      suspendedAt: null,
      ...(type ? { organizationType: type } : {}),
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
        <nav className="tabs" aria-label="Tipo de organización">
          {typeFilters.map(([value, label]) => (
            <Link key={label} href={value ? `/discover?type=${value}` : "/discover"} aria-current={(type ?? "") === value ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <form className="row" style={{ marginBottom: 20, flexWrap: "nowrap" }} role="search">
          {type && <input type="hidden" name="type" value={type} />}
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
                  {isInstitution(community.organizationType) && <span className="tag">{organizationLabels[community.organizationType]}</span>}
                  {community.verifiedAt && <span className="tag tag--ok">Verificada</span>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <PlatformPixel path="/discover" />
    </>
  );
}
