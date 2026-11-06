import type { Metadata } from "next";
import Link from "next/link";

import { PageHeading } from "@/src/components/ui";
import { requirePlatformPage } from "@/src/lib/auth/platform";
import { prisma } from "@/src/lib/db";
import { formatNumber } from "@/src/lib/format";

export const metadata: Metadata = { title: "Resumen" };

export default async function PlatformOverviewPage() {
  await requirePlatformPage();
  const [communities, institutions, users, pendingWhiteLabel, unverified, activeWhiteLabel] = await Promise.all([
    prisma.community.count({ where: { deletedAt: null } }),
    prisma.community.count({ where: { deletedAt: null, organizationType: { not: "CREATOR" } } }),
    prisma.user.count(),
    prisma.whiteLabelConfig.count({ where: { status: "PENDING" } }),
    prisma.community.count({ where: { deletedAt: null, organizationType: { not: "CREATOR" }, verifiedAt: null } }),
    prisma.whiteLabelConfig.count({ where: { status: "APPROVED" } }),
  ]);

  const tasks = [
    { label: "Solicitudes de marca blanca", count: pendingWhiteLabel, href: "/platform/white-label" },
    { label: "Instituciones por verificar", count: unverified, href: "/platform/communities?filter=unverified" },
  ].filter((task) => task.count > 0);

  return (
    <>
      <PageHeading title="Plataforma" description="Vista global de Koru Hub." />
      <section className="metric-strip" aria-label="Indicadores">
        <div><span>Comunidades</span><strong>{formatNumber(communities)}</strong></div>
        <div><span>Instituciones</span><strong>{formatNumber(institutions)}</strong></div>
        <div><span>Usuarios</span><strong>{formatNumber(users)}</strong></div>
        <div><span>Marcas blancas activas</span><strong>{formatNumber(activeWhiteLabel)}</strong></div>
      </section>
      <section className="panel">
        <h2 style={{ marginBottom: 10 }}>Requiere tu aprobación</h2>
        {tasks.length === 0 ? (
          <p className="muted small">Todo al día.</p>
        ) : (
          tasks.map((task) => (
            <Link className="task-row" href={task.href} key={task.label}>
              <span>{task.label}</span>
              <strong>{task.count}</strong>
            </Link>
          ))
        )}
      </section>
    </>
  );
}
