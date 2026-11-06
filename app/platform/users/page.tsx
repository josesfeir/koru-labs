import type { Metadata } from "next";

import { setUserSuspended } from "@/src/actions/platform";
import { ActionForm } from "@/src/components/action-form";
import { Avatar, EmptyState, PageHeading, Pager, SubmitButton } from "@/src/components/ui";
import { requirePlatformPage } from "@/src/lib/auth/platform";
import { prisma } from "@/src/lib/db";
import { formatDate } from "@/src/lib/format";

export const metadata: Metadata = { title: "Usuarios" };

const PAGE_SIZE = 30;

export default async function PlatformUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  await requirePlatformPage();
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 80) ?? "";
  const page = Math.max(1, Number(query.page) || 1);
  const users = await prisma.user.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {},
    omit: { passwordHash: true },
    include: { _count: { select: { memberships: true } } },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
  });

  return (
    <>
      <PageHeading title="Usuarios" />
      <form className="row" style={{ marginBottom: 14, flexWrap: "nowrap" }} role="search">
        <input name="q" type="search" defaultValue={q} placeholder="Buscar por nombre o correo" aria-label="Buscar usuarios" />
        <button className="button button--quiet" type="submit">Buscar</button>
      </form>
      <div className="panel panel--flush">
        {users.length === 0 ? (
          <EmptyState title="No encontramos usuarios" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Persona</th><th>Comunidades</th><th>Registro</th><th>Acciones</th></tr></thead>
              <tbody>
                {users.slice(0, PAGE_SIZE).map((user) => (
                  <tr key={user.id}>
                    <td>
                      <span className="person">
                        <Avatar name={user.name} image={user.image} size="small" />
                        <span><strong>{user.name}</strong><small>{user.email}</small></span>
                      </span>
                    </td>
                    <td className="tabular">{user._count.memberships}</td>
                    <td className="small muted">{formatDate(user.createdAt)}</td>
                    <td>
                      {user.platformRole === "PLATFORM_OWNER" ? (
                        <span className="tag tag--copper">Platform Owner</span>
                      ) : (
                        <ActionForm
                          action={setUserSuspended}
                          fields={{ userId: user.id, suspended: user.suspendedAt ? "no" : "yes" }}
                          confirm={user.suspendedAt ? undefined : `¿Suspender a ${user.name}? Se cerrarán sus sesiones.`}
                          quiet
                        >
                          <SubmitButton small variant="quiet">{user.suspendedAt ? "Reactivar" : "Suspender"}</SubmitButton>
                        </ActionForm>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Pager basePath="/platform/users" page={page} hasNext={users.length > PAGE_SIZE} params={q ? { q } : undefined} />
    </>
  );
}
