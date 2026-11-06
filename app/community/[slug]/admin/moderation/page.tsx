import type { Metadata } from "next";
import Link from "next/link";

import { resolveReport } from "@/src/actions/admin-settings";
import { ActionForm } from "@/src/components/action-form";
import { EmptyState, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { timeAgo } from "@/src/lib/format";

export const metadata: Metadata = { title: "Moderación" };

export default async function ModerationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community } = await requirePagePermission(slug, "moderation.manage");
  const reports = await prisma.report.findMany({
    where: { communityId: community.id, status: "OPEN" },
    include: {
      reporter: { include: { user: { select: { name: true } } } },
      post: { select: { id: true, title: true, body: true } },
      comment: { select: { body: true, postId: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  return (
    <>
      <PageHeading title="Moderación" description="Revisa lo que la comunidad reportó." />
      <div className="panel panel--flush">
        {reports.length === 0 ? (
          <EmptyState title="Sin reportes abiertos">Cuando alguien reporte contenido, aparecerá aquí.</EmptyState>
        ) : (
          reports.map((report) => {
            const postId = report.post?.id ?? report.comment?.postId;
            const text = report.comment?.body ?? report.post?.title ?? "Contenido no disponible";
            return (
              <article className="post-card stack stack--tight" key={report.id}>
                <p className="small muted">{report.reporter.user.name} · {timeAgo(report.createdAt)}</p>
                <p style={{ fontWeight: 700, color: "var(--ink)" }}>{report.reason}</p>
                <p className="post-card__excerpt">{text}</p>
                <div className="row">
                  {postId && <Link className="button button--quiet button--small" href={`/community/${slug}/post/${postId}`}>Ver contexto</Link>}
                  <ActionForm action={resolveReport} fields={{ slug, reportId: report.id, decision: "RESOLVED", hide: "on" }} confirm="¿Ocultar este contenido?" quiet>
                    <SubmitButton small variant="danger">Ocultar contenido</SubmitButton>
                  </ActionForm>
                  <ActionForm action={resolveReport} fields={{ slug, reportId: report.id, decision: "DISMISSED" }} quiet>
                    <SubmitButton small variant="quiet">Descartar</SubmitButton>
                  </ActionForm>
                </div>
              </article>
            );
          })
        )}
      </div>
    </>
  );
}
