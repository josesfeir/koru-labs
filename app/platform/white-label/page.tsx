import type { Metadata } from "next";
import Link from "next/link";

import { reviewWhiteLabel } from "@/src/actions/platform";
import { ActionForm } from "@/src/components/action-form";
import { EmptyState, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePlatformPage } from "@/src/lib/auth/platform";
import { prisma } from "@/src/lib/db";
import { formatDate } from "@/src/lib/format";
import { organizationLabels, whiteLabelStatusLabels } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Marca blanca" };

export default async function PlatformWhiteLabelPage() {
  await requirePlatformPage();
  const configs = await prisma.whiteLabelConfig.findMany({
    include: { community: true },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    take: 100,
  });
  const pending = configs.filter((config) => config.status === "PENDING");
  const reviewed = configs.filter((config) => config.status !== "PENDING");

  return (
    <>
      <PageHeading title="Marca blanca" description="Solo tú puedes aprobar, rechazar o revocar una marca blanca." />
      <section className="panel panel--flush" style={{ marginBottom: 20 }}>
        <h2 style={{ padding: "18px 20px 4px" }}>Por revisar</h2>
        {pending.length === 0 ? (
          <EmptyState title="No hay solicitudes pendientes" />
        ) : (
          pending.map((config) => (
            <article className="post-card stack stack--tight" key={config.id}>
              <div className="row row--between">
                <h3>{config.brandName}</h3>
                <span className="tag">{organizationLabels[config.community.organizationType]}</span>
              </div>
              <p className="small muted">
                <Link className="link" href={`/community/${config.community.slug}/about`}>{config.community.name}</Link>
                {config.customDomain ? ` · ${config.customDomain}` : " · Sin dominio propio"}
                {config.supportEmail && ` · ${config.supportEmail}`}
                {config.community.verifiedAt ? " · Verificada" : " · Sin verificar"}
              </p>
              {config.message && <p>{config.message}</p>}
              <ActionForm action={reviewWhiteLabel} fields={{ configId: config.id, decision: "APPROVED" }} confirm={`¿Aprobar la marca blanca de ${config.brandName}?`}>
                <SubmitButton small>Aprobar</SubmitButton>
              </ActionForm>
              <ActionForm action={reviewWhiteLabel} fields={{ configId: config.id, decision: "REJECTED" }} className="row">
                <input name="note" placeholder="Motivo del rechazo" aria-label="Motivo del rechazo" style={{ flex: 1, minWidth: 180 }} />
                <SubmitButton small variant="quiet">Rechazar</SubmitButton>
              </ActionForm>
            </article>
          ))
        )}
      </section>

      <section className="panel panel--flush">
        <h2 style={{ padding: "18px 16px 6px" }}>Revisadas</h2>
        {reviewed.length === 0 ? (
          <EmptyState title="Aún no hay marcas blancas revisadas" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Marca</th><th>Dominio</th><th>Estado</th><th>Revisión</th><th>Acciones</th></tr></thead>
              <tbody>
                {reviewed.map((config) => (
                  <tr key={config.id}>
                    <td>{config.brandName}</td>
                    <td className="small">{config.customDomain ?? "Sin dominio"}</td>
                    <td><span className={`tag${config.status === "APPROVED" ? " tag--ok" : ""}`}>{whiteLabelStatusLabels[config.status]}</span></td>
                    <td className="small muted">{config.reviewedAt ? formatDate(config.reviewedAt) : "—"}</td>
                    <td>
                      {config.status === "APPROVED" && (
                        <ActionForm action={reviewWhiteLabel} fields={{ configId: config.id, decision: "REVOKED" }} confirm={`¿Revocar la marca blanca de ${config.brandName}?`} quiet>
                          <SubmitButton small variant="quiet">Revocar</SubmitButton>
                        </ActionForm>
                      )}
                    </td>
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
