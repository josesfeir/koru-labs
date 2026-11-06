import type { Metadata } from "next";

import { EmptyState, PageHeading } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { formatDateTime } from "@/src/lib/format";

export const metadata: Metadata = { title: "Actividad" };

const labels: Record<string, string> = {
  "community.updated": "Actualizó los ajustes",
  "community.transferred": "Transfirió la comunidad",
  "community.deleted": "Eliminó la comunidad",
  "member.approved": "Aprobó una solicitud",
  "member.rejected": "Rechazó una solicitud",
  "member.role_changed": "Cambió un rol",
  "member.status.active": "Reactivó a una persona",
  "member.status.suspended": "Suspendió a una persona",
  "member.status.left": "Quitó a una persona",
  "member.xp_adjusted": "Ajustó XP",
  "badge.granted": "Entregó una insignia",
  "invitation.created": "Creó una invitación",
  "gamification.updated": "Cambió las reglas de puntos",
  "levels.updated": "Cambió los niveles",
  "plan.created": "Creó un plan",
  "subscription.activated_manually": "Activó una suscripción a mano",
  "subscription.cancelled": "Canceló una suscripción",
  "post.hidden": "Ocultó una publicación",
  "comment.hidden": "Ocultó un comentario",
  "report.resolved": "Resolvió un reporte",
  "report.dismissed": "Descartó un reporte",
  "whitelabel.requested": "Solicitó marca blanca",
  "whitelabel.approved": "Aprobó la marca blanca",
  "whitelabel.rejected": "Rechazó la marca blanca",
  "whitelabel.revoked": "Revocó la marca blanca",
  "community.verified": "Verificó la comunidad",
  "community.unverified": "Quitó la verificación",
  "community.suspended": "Suspendió la comunidad",
  "community.reactivated": "Reactivó la comunidad",
  "apikey.created": "Creó una clave de API",
  "apikey.revoked": "Revocó una clave de API",
};

export default async function AuditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community } = await requirePagePermission(slug, "audit.read");
  const entries = await prisma.auditLog.findMany({
    where: { communityId: community.id },
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      <PageHeading title="Actividad" description="Registro de las acciones sensibles del equipo." />
      <div className="panel panel--flush">
        {entries.length === 0 ? (
          <EmptyState title="Todavía no hay actividad registrada" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Cuándo</th><th>Quién</th><th>Acción</th></tr></thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="small muted">{formatDateTime(entry.createdAt, community.timezone, community.locale)}</td>
                    <td>{entry.actor.name}</td>
                    <td>{labels[entry.action] ?? entry.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
