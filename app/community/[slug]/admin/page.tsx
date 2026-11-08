import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { EmptyState, PageHeading } from "@/src/components/ui";
import { requireMember } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { formatMoney, formatNumber, nowMs } from "@/src/lib/format";
import { paymentsEnabled } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Resumen" };

const DAY = 86_400_000;

export default async function AdminOverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community, member } = await requireMember(slug);
  if (!can(member.role, "analytics.read")) {
    const fallback = can(member.role, "members.read") ? "members" : "moderation";
    redirect(`/community/${slug}/admin/${fallback}`);
  }

  const id = community.id;
  const now = nowMs();
  const since = new Date(now - 30 * DAY);
  const weeksAgo = new Date(now - 8 * 7 * DAY);
  const sells = paymentsEnabled(community.organizationType);
  const [active, recent, posts, lessons, pendingMembers, openReports, pendingSubscriptions, subscriptions, joins, courses, toGrade] =
    await Promise.all([
      prisma.communityMember.count({ where: { communityId: id, status: "ACTIVE" } }),
      prisma.communityMember.count({ where: { communityId: id, status: "ACTIVE", joinedAt: { gte: since } } }),
      prisma.post.count({ where: { communityId: id, hiddenAt: null, createdAt: { gte: since } } }),
      prisma.lessonProgress.count({ where: { completedAt: { gte: since }, member: { communityId: id } } }),
      prisma.communityMember.count({ where: { communityId: id, status: "PENDING" } }),
      prisma.report.count({ where: { communityId: id, status: "OPEN" } }),
      prisma.subscription.count({ where: { communityId: id, status: "PENDING" } }),
      prisma.subscription.findMany({ where: { communityId: id, status: "ACTIVE" }, select: { amount: true, plan: { select: { interval: true } } } }),
      prisma.communityMember.findMany({ where: { communityId: id, joinedAt: { gte: weeksAgo } }, select: { joinedAt: true } }),
      prisma.course.count({ where: { communityId: id } }),
      prisma.assessmentSubmission.count({ where: { status: "SUBMITTED", assessment: { communityId: id } } }),
    ]);

  const monthly = subscriptions.reduce((sum, subscription) => {
    const months = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12, ONE_TIME: 0 }[subscription.plan.interval];
    return months ? sum + Number(subscription.amount) / months : sum;
  }, 0);

  const weeks = Array.from({ length: 8 }, (_, index) => {
    const end = now - (7 - index) * 7 * DAY;
    const start = end - 7 * DAY;
    return { label: index === 7 ? "Esta" : `-${7 - index}`, count: joins.filter((join) => join.joinedAt.getTime() > start && join.joinedAt.getTime() <= end).length };
  });
  const peak = Math.max(1, ...weeks.map((week) => week.count));

  const tasks = [
    { label: "Solicitudes de ingreso", count: pendingMembers, href: `/community/${slug}/admin/members?status=PENDING` },
    { label: "Planes por activar", count: sells ? pendingSubscriptions : 0, href: `/community/${slug}/admin/plans` },
    { label: "Entregas por corregir", count: can(member.role, "grades.grade") ? toGrade : 0, href: `/community/${slug}/admin/grading` },
    { label: "Reportes abiertos", count: openReports, href: `/community/${slug}/admin/moderation` },
  ].filter((task) => task.count > 0);

  return (
    <>
      <PageHeading title="Resumen" description="Lo que está pasando en tu comunidad durante los últimos 30 días." />
      <section className="metric-strip" aria-label="Indicadores">
        <div><span>Miembros activos</span><strong>{formatNumber(active)}</strong></div>
        <div><span>Nuevos</span><strong>{formatNumber(recent)}</strong></div>
        <div><span>Publicaciones</span><strong>{formatNumber(posts)}</strong></div>
        <div><span>Lecciones completadas</span><strong>{formatNumber(lessons)}</strong></div>
      </section>
      <div className="two-col">
        <section className="panel">
          <h2 style={{ marginBottom: 10 }}>Requiere tu atención</h2>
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
        {sells ? (
        <section className="panel">
          <h2 style={{ marginBottom: 4 }}>Ingresos recurrentes estimados</h2>
          <p style={{ fontFamily: "'Outfit Variable', sans-serif", fontSize: "1.6rem", fontWeight: 700, color: "var(--ink)" }}>
            {formatMoney(monthly, community.currency, community.locale)}
          </p>
          <p className="small muted">
            Calculado por mes con {subscriptions.length} {subscriptions.length === 1 ? "suscripción activa" : "suscripciones activas"}. No son cobros confirmados: la pasarela de pago está pendiente.
          </p>
        </section>
        ) : (
          <section className="panel">
            <h2 style={{ marginBottom: 4 }}>Entregas por corregir</h2>
            <p style={{ fontFamily: "'Outfit Variable', sans-serif", fontSize: "1.6rem", fontWeight: 700, color: "var(--ink)" }}>
              {formatNumber(toGrade)}
            </p>
            <p className="small muted">
              Cuestionarios con desarrollo y tareas que esperan nota. <Link className="link" href={`/community/${slug}/admin/grading`}>Ir a evaluaciones</Link>
            </p>
          </section>
        )}
        <section className="panel">
          <h2 style={{ marginBottom: 14 }}>Nuevos miembros por semana</h2>
          <div className="bars" role="img" aria-label={`Ingresos de miembros en las últimas 8 semanas: ${weeks.map((week) => week.count).join(", ")}`}>
            {weeks.map((week) => (
              <div key={week.label}>
                <span>{week.count}</span>
                <i style={{ height: `${(week.count / peak) * 72}%` }} />
                <span>{week.label}</span>
              </div>
            ))}
          </div>
        </section>
        {courses === 0 && (
          <section className="panel">
            <EmptyState
              title="Publica tu primer curso"
              action={<Link className="button button--primary" href={`/community/${slug}/admin/content`}>Crear curso</Link>}
            >
              Los cursos son el corazón del aprendizaje y dan puntos a tus miembros.
            </EmptyState>
          </section>
        )}
      </div>
    </>
  );
}
