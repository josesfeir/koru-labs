import type { Metadata } from "next";
import Link from "next/link";

import { inviteMember, revokeInvitation } from "@/src/actions/admin-members";
import { ActionForm } from "@/src/components/action-form";
import { Avatar, EmptyState, Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { assignableRoles, roleDescriptions, roleLabels } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { formatDate } from "@/src/lib/format";

export const metadata: Metadata = { title: "Equipo" };

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community, member } = await requirePagePermission(slug, "members.invite");
  const [team, invitations] = await Promise.all([
    prisma.communityMember.findMany({
      where: { communityId: community.id, status: "ACTIVE", role: { not: "MEMBER" } },
      include: { user: { select: { name: true, email: true, image: true } } },
      orderBy: { joinedAt: "asc" },
    }),
    prisma.invitation.findMany({
      where: { communityId: community.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const roles = assignableRoles(member.role);

  return (
    <>
      <PageHeading title="Equipo e invitaciones" description="Delega la operación con roles acotados." />
      <div className="two-col">
        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Invitar a una persona</h2>
          <ActionForm action={inviteMember} fields={{ slug }} className="stack" resetOnSuccess>
            <Field label="Correo"><input name="email" type="email" required /></Field>
            <Field label="Rol">
              <select name="role" defaultValue="MEMBER">
                {roles.includes("MEMBER") || <option value="MEMBER">{roleLabels.MEMBER}</option>}
                {roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
              </select>
            </Field>
            <div><SubmitButton>Crear invitación</SubmitButton></div>
          </ActionForm>
          <details className="role-guide">
            <summary>Qué puede hacer cada rol</summary>
            <dl>
              {(["MEMBER", ...roles.filter((role) => role !== "MEMBER")] as const).map((role) => (
                <div key={role}>
                  <dt>{roleLabels[role]}</dt>
                  <dd>{roleDescriptions[role]}</dd>
                </div>
              ))}
            </dl>
          </details>
        </section>

        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Invitaciones vigentes</h2>
          {invitations.length === 0 ? (
            <p className="small muted">No hay invitaciones pendientes.</p>
          ) : (
            invitations.map((invitation) => (
              <div className="task-row" key={invitation.id}>
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  {invitation.email}
                  <span className="small muted" style={{ display: "block" }}>
                    {roleLabels[invitation.role]} · vence el {formatDate(invitation.expiresAt, community.timezone)}
                  </span>
                </span>
                <ActionForm action={revokeInvitation} fields={{ slug, invitationId: invitation.id }} quiet>
                  <SubmitButton small variant="quiet">Revocar</SubmitButton>
                </ActionForm>
              </div>
            ))
          )}
        </section>
      </div>

      <section className="panel panel--flush" style={{ marginTop: 20 }}>
        {team.length === 0 ? (
          <EmptyState title="Aún no hay equipo" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Persona</th><th>Rol</th></tr></thead>
              <tbody>
                {team.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <Link className="person" href={`/community/${slug}/members/${person.id}`}>
                        <Avatar name={person.user.name} image={person.user.image} size="small" />
                        <span><strong>{person.user.name}</strong><small>{person.user.email}</small></span>
                      </Link>
                    </td>
                    <td>{roleLabels[person.role]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
