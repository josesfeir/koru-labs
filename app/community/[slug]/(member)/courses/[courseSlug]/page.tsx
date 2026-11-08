import { ArrowLeft, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StudentAssessmentList } from "@/src/components/grading/student-assessments";
import { LessonNav } from "@/src/components/lesson-nav";
import { EmptyState } from "@/src/components/ui";
import { progressPercent } from "@/src/lib/access";
import { requireMember } from "@/src/lib/auth/guards";
import { getCourseForViewer } from "@/src/lib/courses";
import { prisma } from "@/src/lib/db";
import { studentGrades } from "@/src/lib/grading/data";

export const metadata: Metadata = { title: "Curso" };

export default async function CoursePage({ params }: { params: Promise<{ slug: string; courseSlug: string }> }) {
  const { slug, courseSlug } = await params;
  const { community, member } = await requireMember(slug);
  const data = await getCourseForViewer(member, courseSlug);
  if (!data) notFound();
  const { course, access, completed, lessons } = data;
  const percent = progressPercent(completed.size, lessons.length);
  const nextLesson = lessons.find((lesson) => !completed.has(lesson.id)) ?? lessons[0];
  const enrollment = await prisma.enrollment.findUnique({
    where: { courseId_memberId: { courseId: course.id, memberId: member.id } },
  });
  const base = `/community/${slug}/courses/${course.slug}`;
  const [grades] = access.allowed ? await studentGrades(community, member.id, course.id) : [];

  return (
    <main className="page community-page stack">
      <Link className="meta-button" href={`/community/${slug}/courses`} style={{ alignSelf: "flex-start" }}>
        <ArrowLeft size={16} aria-hidden /> Todos los cursos
      </Link>
      <section className="panel stack">
        <div>
          <h1>{course.title}</h1>
          {course.summary && <p className="muted" style={{ marginTop: 6, maxWidth: "65ch" }}>{course.summary}</p>}
        </div>
        {!access.allowed ? (
          <p className="notice notice--info">
            <Lock size={14} aria-hidden style={{ display: "inline", marginRight: 6 }} />
            {access.reason === "level"
              ? `Este curso se desbloquea en el nivel ${access.requiredLevel}. Tú vas en el nivel ${member.level}.`
              : `Este curso está incluido en ${course.plan?.name ?? "un plan"}.`}
            {access.reason === "plan" && (
              <> <Link className="link" href={`/community/${slug}/about`}>Ver planes</Link></>
            )}
          </p>
        ) : lessons.length === 0 ? (
          <EmptyState title="Este curso todavía no tiene lecciones" />
        ) : (
          <>
            <div className="meter"><span style={{ width: `${percent}%` }} /></div>
            <div className="row row--between">
              <span className="small muted">{completed.size} de {lessons.length} lecciones · {percent}%</span>
              <div className="row">
                {enrollment?.completedAt && (
                  <Link className="button button--quiet" href={`${base}/certificate`}>Ver certificado</Link>
                )}
                <Link className="button button--primary" href={`${base}/${nextLesson.slug}`}>
                  {completed.size === 0 ? "Empezar" : percent === 100 ? "Repasar" : "Continuar"}
                </Link>
              </div>
            </div>
          </>
        )}
      </section>
      {grades && (
        <section className="panel">
          <div className="panel__head">
            <h2>Evaluaciones</h2>
            {grades.final && (
              <span className="row small muted" style={{ gap: 8 }}>
                {grades.complete ? "Nota final" : "Promedio a la fecha"}
                <span className={`grade-pill ${grades.final.passed ? "grade-pill--pass" : "grade-pill--fail"}`}>{grades.final.label}</span>
              </span>
            )}
          </div>
          <StudentAssessmentList slug={slug} items={grades.items} timezone={community.timezone} locale={community.locale} />
        </section>
      )}
      {access.allowed && lessons.length > 0 && (
        <LessonNav base={base} modules={course.modules} completed={completed} />
      )}
    </main>
  );
}
