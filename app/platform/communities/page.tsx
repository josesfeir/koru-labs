import type { Metadata } from "next";
import Link from "next/link";

import { setCommunitySuspended, setCommunityVerified } from "@/src/actions/platform";
import { ActionForm } from "@/src/components/action-form";
import { EmptyState, PageHeading, Pager, SubmitButton } from "@/src/components/ui";
import { requirePlatformPage } from "@/src/lib/auth/platform";
import { prisma } from "@/src/lib/db";
import { organizationLabels } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Comunidades" };

const PAGE_SIZE = 25;

export default async function PlatformCommunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string; page?: string }>;
}) {
  await requirePlatformPage();
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 80) ?? "";
  const unverifiedOnly = query.filter === "unverified";
  const page = Math.max(1, Number(query.page) || 1);
  const communities = await prisma.community.findMany({
    where: {
      deletedAt: null,
      ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
      ...(unverifiedOnly ? { organizationType: { not: "CREATOR" as const }, verifiedAt: null } : {}),
    },
    include: {
      _count: { select: { members: { where: { status: "ACTIVE" } } } },
      members: { where: { role: "OWNER" }, include: { user: { select: { name: true, email: true } } } },
    },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
  });

  return (
    <>
      <PageHeading title="Comunidades" description="Verifica instituciones y suspende comunidades que incumplan." />
      <nav className="tabs" aria-label="Filtro">
        <Link href="/platform/communities" aria-current={!unverifiedOnly ? "page" : undefined}>Todas</Link>
        <Link href="/platform/communities?filter=unverified" aria-current={unverifiedOnly ? "page" : undefined}>Por verificar</Link>
      </nav>
      <form className="row" style={{ marginBottom: 14, flexWrap: "nowrap" }} role="search">
        <input name="q" type="search" defaultValue={q} placeholder="Buscar por nombre" aria-label="Buscar comunidades" />
        <button className="button button--quiet" type="submit">Buscar</button>
      </form>
      <div className="panel panel--flush">
        {communities.length === 0 ? (
          <EmptyState title="No hay comunidades en esta lista" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Comunidad</th><th>Tipo</th><th>Dueño</th><th>Miembros</th><th>Acciones</th></tr></thead>
              <tbody>
                {communities.slice(0, PAGE_SIZE).map((community) => {
                  const owner = community.members[0]?.user;
                  return (
                    <tr key={community.id}>
                      <td>
                        <span className="person">
                          <span>
                            <strong>{community.name}</strong>
                            <small>
                              {community.legalName ?? community.slug}
                              {community.website && (
                                <> · <a className="link" href={community.website} target="_blank" rel="noopener noreferrer">Sitio web</a></>
                              )}
                            </small>
                          </span>
                        </span>
                      </td>
                      <td className="small">
                        {organizationLabels[community.organizationType]}
                        <span className="row" style={{ marginTop: 4 }}>
                          {community.verifiedAt && <span className="tag tag--ok">Verificada</span>}
                          {community.suspendedAt && <span className="tag tag--danger">Suspendida</span>}
                        </span>
                      </td>
                      <td className="small">{owner ? <>{owner.name}<br /><span className="muted">{owner.email}</span></> : "—"}</td>
                      <td className="tabular">{community._count.members}</td>
                      <td>
                        <div className="row">
                          <ActionForm action={setCommunityVerified} fields={{ communityId: community.id, verified: community.verifiedAt ? "no" : "yes" }} quiet>
                            <SubmitButton small variant="quiet">{community.verifiedAt ? "Quitar verificación" : "Verificar"}</SubmitButton>
                          </ActionForm>
                          <ActionForm
                            action={setCommunitySuspended}
                            fields={{ communityId: community.id, suspended: community.suspendedAt ? "no" : "yes" }}
                            confirm={community.suspendedAt ? undefined : `¿Suspender ${community.name}? Nadie podrá entrar y sus claves de API dejarán de funcionar.`}
                            quiet
                          >
                            <SubmitButton small variant="quiet">{community.suspendedAt ? "Reactivar" : "Suspender"}</SubmitButton>
                          </ActionForm>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Pager
        basePath="/platform/communities"
        page={page}
        hasNext={communities.length > PAGE_SIZE}
        params={{ ...(q ? { q } : {}), ...(unverifiedOnly ? { filter: "unverified" } : {}) }}
      />
    </>
  );
}
