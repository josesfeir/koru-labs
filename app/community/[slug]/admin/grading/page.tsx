import { ChevronRight, Scale as ScaleIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState, PageHeading } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { effectiveScale } from "@/src/lib/grading/data";
import { describeScale } from "@/src/lib/grading/scale";

export const metadata: Metadata = { title: "Evaluaciones" };

export default async function GradingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community, member } = await requirePagePermission(slug, "grades.grade");
  const [courses, pending, scale] = await Promise.all([
    prisma.course.findMany({
      where: { communityId: community.id, status: { not: "ARCHIVED" } },
      include: { _count: { select: { assessments: true } }, gradingScale: { select: { name: true } } },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    prisma.assessmentSubmission.groupBy({
      by: ["assessmentId"],
      where: { status: "SUBMITTED", assessment: { communityId: community.id } },
      _count: true,
    }),
    effectiveScale(community),
  ]);
  const assessmentCourse = new Map(
    (
      await prisma.assessment.findMany({
        where: { id: { in: pending.map((row) => row.assessmentId) } },
        select: { id: true, courseId: true },
      })
    ).map((row) => [row.id, row.courseId]),
  );
  const pendingByCourse = new Map<string, number>();
  for (const row of pending) {
    const courseId = assessmentCourse.get(row.assessmentId);
    if (courseId) pendingByCourse.set(courseId, (pendingByCourse.get(courseId) ?? 0) + row._count);
  }
  const totalPending = pending.reduce((sum, row) => sum + row._count, 0);
  const base = `/community/${slug}/admin/grading`;

  return (
    <>
      <PageHeading title="Evaluaciones" description="Cuestionarios, tareas y libro de notas de cada curso.">
        {can(member.role, "grades.manage") && (
          <Link className="button button--quiet" href={`${base}/scales`}>
            <ScaleIcon size={16} aria-hidden /> Escalas de notas
          </Link>
        )}
      </PageHeading>

      <section className="metric-strip metric-strip--3" aria-label="Indicadores">
        <div><span>Cursos</span><strong>{courses.length}</strong></div>
        <div><span>Evaluaciones</span><strong>{courses.reduce((sum, course) => sum + course._count.assessments, 0)}</strong></div>
        <div><span>Por corregir</span><strong>{totalPending}</strong></div>
      </section>

      <p className="small muted" style={{ marginBottom: 14 }}>
        Escala predeterminada: <strong>{scale.name}</strong> · {describeScale(scale, community.locale)}
      </p>

      {courses.length === 0 ? (
        <section className="panel">
          <EmptyState
            title="Aún no hay cursos"
            action={<Link className="button button--primary" href={`/community/${slug}/admin/content`}>Crear un curso</Link>}
          >
            Las evaluaciones viven dentro de un curso. Crea uno y vuelve aquí.
          </EmptyState>
        </section>
      ) : (
        <section className="panel panel--flush">
          {courses.map((course) => {
            const waiting = pendingByCourse.get(course.id) ?? 0;
            return (
              <Link className="list-row" href={`${base}/${course.id}`} key={course.id}>
                <span>
                  <strong>{course.title}</strong>
                  <small>
                    {course._count.assessments === 1 ? "1 evaluación" : `${course._count.assessments} evaluaciones`}
                    {course.gradingScale && ` · ${course.gradingScale.name}`}
                    {course.status === "DRAFT" && " · borrador"}
                  </small>
                </span>
                <span className="row" style={{ flexWrap: "nowrap" }}>
                  {waiting > 0 && <span className="tag tag--copper">{waiting} por corregir</span>}
                  <ChevronRight size={18} aria-hidden />
                </span>
              </Link>
            );
          })}
        </section>
      )}
    </>
  );
}
