import { BookOpen, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState, PageHeading } from "@/src/components/ui";
import { courseAccess, progressPercent } from "@/src/lib/access";
import { requireMember } from "@/src/lib/auth/guards";
import { can, isStaff } from "@/src/lib/auth/permissions";
import { getActivePlanIds } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";

export const metadata: Metadata = { title: "Cursos" };

export default async function CoursesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community, member } = await requireMember(slug);
  const staff = isStaff(member.role);
  const [courses, activePlanIds, progress] = await Promise.all([
    prisma.course.findMany({
      where: { communityId: community.id, status: staff ? { not: "ARCHIVED" } : "PUBLISHED" },
      include: {
        plan: { select: { name: true } },
        _count: { select: { lessons: { where: { published: true } } } },
      },
      orderBy: { position: "asc" },
    }),
    getActivePlanIds(member.id),
    prisma.lessonProgress.findMany({
      where: { memberId: member.id, lesson: { published: true } },
      select: { lesson: { select: { courseId: true } } },
    }),
  ]);
  const doneByCourse = new Map<string, number>();
  for (const item of progress) {
    doneByCourse.set(item.lesson.courseId, (doneByCourse.get(item.lesson.courseId) ?? 0) + 1);
  }

  return (
    <main className="page community-page">
      <PageHeading title="Cursos" description="Aprende a tu ritmo y retoma donde lo dejaste.">
        <Link className="button button--quiet" href={`/community/${slug}/grades`}>Mis notas</Link>
        {can(member.role, "content.manage_courses") && (
          <Link className="button button--quiet" href={`/community/${slug}/admin/content`}>Gestionar cursos</Link>
        )}
      </PageHeading>
      {courses.length === 0 ? (
        <div className="panel">
          <EmptyState title="Aún no hay cursos publicados">Cuando el equipo publique uno, aparecerá aquí.</EmptyState>
        </div>
      ) : (
        <div className="card-grid">
          {courses.map((course) => {
            const access = courseAccess(course, { ...member, activePlanIds });
            const percent = progressPercent(doneByCourse.get(course.id) ?? 0, course._count.lessons);
            return (
              <Link className="course-card" href={`/community/${slug}/courses/${course.slug}`} key={course.id}>
                <div className="course-card__cover">
                  {course.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- URL externa configurada por la comunidad
                    <img src={course.coverUrl} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <BookOpen size={30} strokeWidth={1.5} aria-hidden />
                  )}
                </div>
                <div className="course-card__body">
                  <h2>{course.title}</h2>
                  <p>{course.summary ?? `${course._count.lessons} lecciones`}</p>
                  {course.status === "DRAFT" && <span className="tag" style={{ alignSelf: "flex-start" }}>Borrador</span>}
                  {access.allowed ? (
                    <>
                      <div className="meter"><span style={{ width: `${percent}%` }} /></div>
                      <span className="small muted">{percent}% completado</span>
                    </>
                  ) : (
                    <span className="tag tag--copper" style={{ alignSelf: "flex-start" }}>
                      <Lock size={12} aria-hidden />
                      {access.reason === "level" ? `Se desbloquea en nivel ${access.requiredLevel}` : `Incluido en ${course.plan?.name ?? "un plan"}`}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
