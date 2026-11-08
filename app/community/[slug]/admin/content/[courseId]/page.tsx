import { ArrowDown, ArrowLeft, ArrowUp, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { createLesson, createModule, deleteModule, moveLesson, updateCourse } from "@/src/actions/admin-content";
import { ActionForm } from "@/src/components/action-form";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { paymentsEnabled } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Editar curso" };

export default async function CourseEditorPage({ params }: { params: Promise<{ slug: string; courseId: string }> }) {
  const { slug, courseId } = await params;
  const { community } = await requirePagePermission(slug, "content.manage_courses");
  const course = await prisma.course.findFirst({
    where: { id: courseId, communityId: community.id },
    include: {
      modules: {
        orderBy: { position: "asc" },
        include: { lessons: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
      },
    },
  });
  if (!course) notFound();
  const sellsPlans = paymentsEnabled(community.organizationType);
  const plans = sellsPlans ? await prisma.plan.findMany({ where: { communityId: community.id, active: true } }) : [];
  const base = `/community/${slug}/admin/content`;

  return (
    <>
      <Link className="meta-button" href={base} style={{ marginBottom: 10 }}><ArrowLeft size={16} aria-hidden /> Cursos</Link>
      <PageHeading title={course.title}>
        <Link className="button button--quiet" href={`/community/${slug}/courses/${course.slug}`}>Ver como miembro</Link>
      </PageHeading>
      <div className="two-col">
        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Ajustes del curso</h2>
          <ActionForm action={updateCourse} fields={{ slug, courseId: course.id }} className="stack">
            <Field label="Título"><input name="title" defaultValue={course.title} required /></Field>
            <Field label="Resumen"><textarea name="summary" defaultValue={course.summary ?? ""} maxLength={600} /></Field>
            <Field label="Portada (URL)"><input name="coverUrl" type="url" defaultValue={course.coverUrl ?? ""} /></Field>
            <Field label="Estado">
              <select name="status" defaultValue={course.status}>
                <option value="DRAFT">Borrador</option>
                <option value="PUBLISHED">Publicado</option>
                <option value="ARCHIVED">Archivado</option>
              </select>
            </Field>
            <Field label="Acceso" hint={sellsPlans ? "El nivel premia la participación; el plan lo reserva a quienes tengan una suscripción activa." : "El nivel premia la participación."}>
              <select name="access" defaultValue={course.access}>
                <option value="OPEN">Abierto a todos los estudiantes</option>
                <option value="LEVEL">Se desbloquea por nivel</option>
                {sellsPlans && <option value="PLAN">Incluido en un plan</option>}
              </select>
            </Field>
            <div className="form-grid">
              <Field label="Nivel requerido">
                <input name="requiredLevel" type="number" min={1} max={100} defaultValue={course.requiredLevel ?? 1} />
              </Field>
              {sellsPlans ? (
                <Field label="Plan requerido">
                  <select name="planId" defaultValue={course.planId ?? ""}>
                    <option value="">Sin plan</option>
                    {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
                  </select>
                </Field>
              ) : (
                <input type="hidden" name="planId" value="" />
              )}
            </div>
            <div><SubmitButton>Guardar curso</SubmitButton></div>
          </ActionForm>
        </section>

        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Contenido</h2>
          {course.modules.map((module) => (
            <div className="outline-module" key={module.id}>
              <div className="row row--between">
                <h3>{module.title}</h3>
                {course.modules.length > 1 && (
                  <ActionForm action={deleteModule} fields={{ slug, moduleId: module.id }} confirm={`¿Eliminar ${module.title} y sus lecciones?`} quiet>
                    <button className="icon-button" type="submit" aria-label={`Eliminar ${module.title}`}><Trash2 size={16} aria-hidden /></button>
                  </ActionForm>
                )}
              </div>
              {module.lessons.map((lesson, index) => (
                <div className="outline-lesson" key={lesson.id}>
                  <Link className="link" href={`${base}/${course.id}/lessons/${lesson.id}`}>{lesson.title}</Link>
                  <span className="row" style={{ flexWrap: "nowrap", gap: 2 }}>
                    {!lesson.published && <span className="tag">Borrador</span>}
                    {index > 0 && (
                      <ActionForm action={moveLesson} fields={{ slug, lessonId: lesson.id, direction: "up" }} quiet>
                        <button className="icon-button" type="submit" aria-label={`Subir ${lesson.title}`}><ArrowUp size={15} aria-hidden /></button>
                      </ActionForm>
                    )}
                    {index < module.lessons.length - 1 && (
                      <ActionForm action={moveLesson} fields={{ slug, lessonId: lesson.id, direction: "down" }} quiet>
                        <button className="icon-button" type="submit" aria-label={`Bajar ${lesson.title}`}><ArrowDown size={15} aria-hidden /></button>
                      </ActionForm>
                    )}
                  </span>
                </div>
              ))}
              <ActionForm action={createLesson} fields={{ slug, moduleId: module.id }} className="row">
                <input name="title" placeholder="Lección nueva" aria-label={`Lección nueva en ${module.title}`} required style={{ flex: 1, minWidth: 140 }} />
                <SubmitButton small variant="quiet">Agregar</SubmitButton>
              </ActionForm>
            </div>
          ))}
          <div className="outline-module">
            <ActionForm action={createModule} fields={{ slug, courseId: course.id }} className="row" resetOnSuccess quiet>
              <input name="title" placeholder="Módulo nuevo" aria-label="Módulo nuevo" required style={{ flex: 1, minWidth: 140 }} />
              <SubmitButton small variant="quiet">Agregar módulo</SubmitButton>
            </ActionForm>
          </div>
        </section>
      </div>
    </>
  );
}
