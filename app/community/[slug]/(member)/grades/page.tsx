import type { Metadata } from "next";
import Link from "next/link";

import { StudentAssessmentList } from "@/src/components/grading/student-assessments";
import { EmptyState, PageHeading } from "@/src/components/ui";
import { requireMember } from "@/src/lib/auth/guards";
import { studentGrades } from "@/src/lib/grading/data";
import { describeScale } from "@/src/lib/grading/scale";

export const metadata: Metadata = { title: "Mis notas" };

export default async function GradesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community, member } = await requireMember(slug);
  const courses = await studentGrades(community, member.id);

  return (
    <main className="page page--narrow community-page">
      <PageHeading title="Mis notas" description="Tus evaluaciones y tu promedio en cada curso." />
      {courses.length === 0 ? (
        <section className="panel">
          <EmptyState title="Aún no tienes evaluaciones" action={<Link className="button button--quiet" href={`/community/${slug}/courses`}>Ver cursos</Link>}>
            Cuando tus cursos publiquen evaluaciones, tus notas aparecerán aquí.
          </EmptyState>
        </section>
      ) : (
        <div className="stack stack--wide">
          {courses.map(({ course, scale, items, final, complete }) => (
            <section className="panel" key={course.id}>
              <div className="panel__head">
                <div>
                  <h2><Link className="link" href={`/community/${slug}/courses/${course.slug}`}>{course.title}</Link></h2>
                  <p className="small muted">{describeScale(scale, community.locale)}</p>
                </div>
                {final && (
                  <div className="grade-hero">
                    <span className="small muted">{complete ? "Nota final" : "Promedio a la fecha"}</span>
                    <span className={`grade-pill grade-pill--hero ${final.passed ? "grade-pill--pass" : "grade-pill--fail"}`}>{final.label}</span>
                  </div>
                )}
              </div>
              <StudentAssessmentList slug={slug} items={items} timezone={community.timezone} locale={community.locale} />
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
