import type { Metadata } from "next";
import Link from "next/link";

import { createCourse } from "@/src/actions/admin-content";
import { ActionForm } from "@/src/components/action-form";
import { EmptyState, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";

export const metadata: Metadata = { title: "Cursos" };

export const statusLabels = { DRAFT: "Borrador", PUBLISHED: "Publicado", ARCHIVED: "Archivado" } as const;

export default async function AdminContentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community } = await requirePagePermission(slug, "content.manage_courses");
  const courses = await prisma.course.findMany({
    where: { communityId: community.id },
    include: { _count: { select: { lessons: true, enrollments: true } } },
    orderBy: { position: "asc" },
  });

  return (
    <>
      <PageHeading title="Cursos" description="Crea cursos con módulos, lecciones y cuestionarios." />
      <section className="panel" style={{ marginBottom: 20 }}>
        <ActionForm action={createCourse} fields={{ slug }} className="row" >
          <input name="title" placeholder="Título del curso nuevo" aria-label="Título del curso" required minLength={3} style={{ flex: 1, minWidth: 200 }} />
          <SubmitButton>Crear curso</SubmitButton>
        </ActionForm>
      </section>
      <div className="panel panel--flush">
        {courses.length === 0 ? (
          <EmptyState title="Todavía no hay cursos">Crea el primero con el formulario de arriba.</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Curso</th><th>Estado</th><th>Lecciones</th><th>Inscritos</th></tr></thead>
              <tbody>
                {courses.map((course) => (
                  <tr key={course.id}>
                    <td><Link className="link" href={`/community/${slug}/admin/content/${course.id}`}>{course.title}</Link></td>
                    <td><span className={`tag${course.status === "PUBLISHED" ? " tag--ok" : ""}`}>{statusLabels[course.status]}</span></td>
                    <td className="tabular">{course._count.lessons}</td>
                    <td className="tabular">{course._count.enrollments}</td>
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
