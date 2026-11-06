import type { Metadata } from "next";
import Link from "next/link";

import { adjustMemberXp, grantBadge, reviewMember, setMemberRole, setMemberStatus } from "@/src/actions/admin-members";
import { ActionForm } from "@/src/components/action-form";
import { Avatar, EmptyState, LevelChip, PageHeading, Pager, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { assignableRoles, can, outranks, roleLabels } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { formatDate, formatNumber } from "@/src/lib/format";

export const metadata: Metadata = { title: "Miembros" };

const PAGE_SIZE = 25;
const statuses = [
  ["ACTIVE", "Activos"],
  ["PENDING", "Solicitudes"],
  ["SUSPENDED", "Suspendidos"],
] as const;

export default async function AdminMembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const status = statuses.find(([value]) => value === query.status)?.[0] ?? "ACTIVE";
  const q = query.q?.trim().slice(0, 80) ?? "";
  const page = Math.max(1, Number(query.page) || 1);
  const { community, member: viewer } = await requirePagePermission(slug, "members.read");
  const canManageRoles = can(viewer.role, "members.manage_roles");
  const canSuspend = can(viewer.role, "members.suspend");
  const canReview = can(viewer.role, "members.invite");
  const canGamify = can(viewer.role, "gamification.manage");
  const showEmail = can(viewer.role, "members.invite");

  const [members, badges] = await Promise.all([
    prisma.communityMember.findMany({
      where: {
        communityId: community.id,
        status,
        ...(q
          ? {
              user: {
                OR: [
                  { name: { contains: q, mode: "insensitive" as const } },
                  ...(showEmail ? [{ email: { contains: q, mode: "insensitive" as const } }] : []),
                ],
              },
            }
          : {}),
      },
      include: { user: { select: { name: true, email: true, image: true } } },
      orderBy: { joinedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
    }),
    canGamify ? prisma.badge.findMany({ where: { communityId: community.id, active: true } }) : [],
  ]);
  const roles = assignableRoles(viewer.role);

  return (
    <>
      <PageHeading title="Miembros" description="Aprueba solicitudes, cambia roles y gestiona el acceso." />
      <nav className="tabs" aria-label="Estado">
        {statuses.map(([value, label]) => (
          <Link key={value} href={`/community/${slug}/admin/members?status=${value}`} aria-current={status === value ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      <form className="row" style={{ marginBottom: 14, flexWrap: "nowrap" }} role="search">
        <input type="hidden" name="status" value={status} />
        <input name="q" type="search" defaultValue={q} placeholder="Buscar" aria-label="Buscar miembros" />
        <button className="button button--quiet" type="submit">Buscar</button>
      </form>
      <div className="panel panel--flush">
        {members.length === 0 ? (
          <EmptyState title={status === "PENDING" ? "No hay solicitudes pendientes" : "No hay personas en esta lista"} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Persona</th><th>Rol</th><th>Nivel</th><th>Ingreso</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                {members.slice(0, PAGE_SIZE).map((member) => {
                  const manageable = outranks(viewer.role, member.role);
                  return (
                    <tr key={member.id}>
                      <td>
                        <Link className="person" href={`/community/${slug}/members/${member.id}`}>
                          <Avatar name={member.user.name} image={member.user.image} size="small" />
                          <span>
                            <strong>{member.user.name}</strong>
                            {showEmail && <small>{member.user.email}</small>}
                          </span>
                        </Link>
                      </td>
                      <td>
                        {canManageRoles && manageable && status === "ACTIVE" ? (
                          <ActionForm action={setMemberRole} fields={{ slug, memberId: member.id }} className="row" quiet>
                            <select name="role" defaultValue={member.role} aria-label={`Rol de ${member.user.name}`} style={{ minWidth: 160 }}>
                              {roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
                            </select>
                            <SubmitButton variant="quiet" small>Guardar</SubmitButton>
                          </ActionForm>
                        ) : (
                          roleLabels[member.role]
                        )}
                      </td>
                      <td>
                        <span className="row" style={{ flexWrap: "nowrap" }}>
                          <LevelChip level={member.level} />
                          <span className="small muted tabular">{formatNumber(member.xp)} XP</span>
                        </span>
                      </td>
                      <td className="small muted">{formatDate(member.joinedAt, community.timezone)}</td>
                      <td>
                        <div className="row">
                          {status === "PENDING" && canReview && (
                            <>
                              <ActionForm action={reviewMember} fields={{ slug, memberId: member.id, decision: "approve" }} quiet>
                                <SubmitButton small>Aprobar</SubmitButton>
                              </ActionForm>
                              <ActionForm action={reviewMember} fields={{ slug, memberId: member.id, decision: "reject" }} quiet>
                                <SubmitButton small variant="quiet">Rechazar</SubmitButton>
                              </ActionForm>
                            </>
                          )}
                          {status === "ACTIVE" && canSuspend && manageable && (
                            <>
                              <ActionForm action={setMemberStatus} fields={{ slug, memberId: member.id, status: "SUSPENDED" }} confirm={`¿Suspender a ${member.user.name}?`} quiet>
                                <SubmitButton small variant="quiet">Suspender</SubmitButton>
                              </ActionForm>
                              <ActionForm action={setMemberStatus} fields={{ slug, memberId: member.id, status: "LEFT" }} confirm={`¿Quitar a ${member.user.name} de la comunidad?`} quiet>
                                <SubmitButton small variant="quiet">Quitar</SubmitButton>
                              </ActionForm>
                            </>
                          )}
                          {status === "SUSPENDED" && canSuspend && manageable && (
                            <ActionForm action={setMemberStatus} fields={{ slug, memberId: member.id, status: "ACTIVE" }} quiet>
                              <SubmitButton small variant="quiet">Reactivar</SubmitButton>
                            </ActionForm>
                          )}
                          {status === "ACTIVE" && canGamify && (
                            <details className="inline-disclosure">
                              <summary className="meta-button" style={{ marginLeft: 0 }}>XP e insignias</summary>
                              <div className="stack stack--tight" style={{ minWidth: 240, marginTop: 8 }}>
                                <ActionForm action={adjustMemberXp} fields={{ slug, memberId: member.id }} className="stack stack--tight" resetOnSuccess>
                                  <input name="points" type="number" placeholder="+50 o -20" aria-label="Puntos a ajustar" required />
                                  <input name="note" placeholder="Motivo" aria-label="Motivo del ajuste" required />
                                  <div><SubmitButton small variant="quiet">Ajustar XP</SubmitButton></div>
                                </ActionForm>
                                <ActionForm action={grantBadge} fields={{ slug, memberId: member.id }} className="row">
                                  <select name="badgeId" aria-label="Insignia" defaultValue="">
                                    <option value="" disabled>Elegir insignia</option>
                                    {badges.map((badge) => <option key={badge.id} value={badge.id}>{badge.name}</option>)}
                                  </select>
                                  <SubmitButton small variant="quiet">Entregar</SubmitButton>
                                </ActionForm>
                              </div>
                            </details>
                          )}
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
      <Pager basePath={`/community/${slug}/admin/members`} page={page} hasNext={members.length > PAGE_SIZE} params={{ status, ...(q ? { q } : {}) }} />
    </>
  );
}
