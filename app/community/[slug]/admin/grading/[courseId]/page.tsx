import { ArrowDown, ArrowLeft, ArrowUp, Download, FileText, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { createAssessment, moveAssessment, setCourseScale } from "@/src/actions/grading";
import { ActionForm } from "@/src/components/action-form";
import { Avatar, EmptyState, Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { formatDateTime } from "@/src/lib/format";
import { courseGradebook } from "@/src/lib/grading/data";
import { assessmentStatusLabels as statusLabels } from "@/src/lib/grading/assessment";
import { describeScale } from "@/src/lib/grading/scale";

export const metadata: Metadata = { title: "Evaluaciones del curso" };

export default async function CourseGradingPage({ params }: { params: Promise<{ slug: string; courseId: string }> }) {
  const { slug, courseId } = await params;
  const { community, member } = await requirePagePermission(slug, "grades.grade");
  const canManage = can(member.role, "grades.manage");
  const book = await courseGradebook(community, courseId);
  if (!book) notFound();
  const { course, scale, table, weightTotal } = book;

  const [all, pending, scales] = await Promise.all([
    prisma.assessment.findMany({
      where: { courseId: course.id },
      include: { _count: { select: { questions: true } } },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    prisma.assessmentSubmission.groupBy({
      by: ["assessmentId"],
      where: { status: "SUBMITTED", assessment: { courseId: course.id } },
      _count: true,
    }),
    canManage ? prisma.gradingScale.findMany({ where: { communityId: community.id }, orderBy: { createdAt: "asc" } }) : [],
  ]);
  const pendingOf = new Map(pending.map((row) => [row.assessmentId, row._count]));
  const base = `/community/${slug}/admin/grading/${course.id}`;
  const visible = book.assessments;

  return (
    <>
      <Link className="meta-button" href={`/community/${slug}/admin/grading`} style={{ marginBottom: 10 }}>
        <ArrowLeft size={16} aria-hidden /> Evaluaciones
      </Link>
      <PageHeading title={course.title} description={`${scale.name} · ${describeScale(scale, community.locale)}`}>
        {visible.length > 0 && table.length > 0 && (
          <a className="button button--quiet" href={`${base}/export`} download>
            <Download size={16} aria-hidden /> Descargar notas (CSV)
          </a>
        )}
      </PageHeading>

      <div className="two-col" style={{ marginBottom: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <h2>Evaluaciones</h2>
            {weightTotal > 0 && Math.abs(weightTotal - 100) > 0.01 && (
              <span className="tag tag--danger" title="La nota final se calcula igual, proporcional a los pesos.">Ponderaciones suman {weightTotal} %</span>
            )}
          </div>
          {all.length === 0 && <p className="small muted">Crea la primera evaluación del curso.</p>}
          {all.map((assessment, index) => {
            const waiting = pendingOf.get(assessment.id) ?? 0;
            return (
              <div className="outline-lesson" key={assessment.id}>
                <span className="row" style={{ gap: 8, minWidth: 0 }}>
                  {assessment.kind === "QUIZ" ? <ListChecks size={16} aria-hidden /> : <FileText size={16} aria-hidden />}
                  <span style={{ minWidth: 0 }}>
                    <Link className="link" href={`${base}/${assessment.id}`}>{assessment.title}</Link>
                    <small className="muted" style={{ display: "block" }}>
                      {assessment.kind === "QUIZ" ? `${assessment._count.questions} preguntas` : "Tarea"}
                      {assessment.weight > 0 && ` · ${assessment.weight} %`}
                      {assessment.dueAt && ` · cierra ${formatDateTime(assessment.dueAt, community.timezone, community.locale)}`}
                    </small>
                  </span>
                </span>
                <span className="row" style={{ flexWrap: "nowrap", gap: 4 }}>
                  {waiting > 0 && <span className="tag tag--copper">{waiting} por corregir</span>}
                  <span className={`tag${assessment.status === "PUBLISHED" ? " tag--ok" : ""}`}>{statusLabels[assessment.status]}</span>
                  {canManage && index > 0 && (
                    <ActionForm action={moveAssessment} fields={{ slug, assessmentId: assessment.id, direction: "up" }} quiet>
                      <button className="icon-button" type="submit" aria-label={`Subir ${assessment.title}`}><ArrowUp size={15} aria-hidden /></button>
                    </ActionForm>
                  )}
                  {canManage && index < all.length - 1 && (
                    <ActionForm action={moveAssessment} fields={{ slug, assessmentId: assessment.id, direction: "down" }} quiet>
                      <button className="icon-button" type="submit" aria-label={`Bajar ${assessment.title}`}><ArrowDown size={15} aria-hidden /></button>
                    </ActionForm>
                  )}
                </span>
              </div>
            );
          })}
        </section>

        {canManage && (
          <section className="panel stack">
            <h2>Nueva evaluación</h2>
            <ActionForm action={createAssessment} fields={{ slug, courseId: course.id }} className="stack">
              <Field label="Título"><input name="title" required minLength={3} maxLength={120} placeholder="Ej.: Prueba 1 — Unidad de fracciones" /></Field>
              <fieldset className="choice-cards">
                <legend className="field__label">Tipo</legend>
                <label className="choice-card">
                  <input type="radio" name="kind" value="QUIZ" defaultChecked />
                  <ListChecks size={20} aria-hidden />
                  <span><strong>Cuestionario</strong><small>Alternativas, verdadero o falso, respuesta corta y desarrollo. Se corrige solo, salvo el desarrollo.</small></span>
                </label>
                <label className="choice-card">
                  <input type="radio" name="kind" value="ASSIGNMENT" />
                  <FileText size={20} aria-hidden />
                  <span><strong>Tarea</strong><small>El estudiante entrega un texto o un enlace y tú lo calificas.</small></span>
                </label>
              </fieldset>
              <div><SubmitButton>Crear evaluación</SubmitButton></div>
            </ActionForm>
            <hr className="divider" />
            <ActionForm action={setCourseScale} fields={{ slug, courseId: course.id }} className="row">
              <div style={{ flex: 1, minWidth: 200 }}>
                <Field label="Escala de este curso">
                  <select name="scaleId" defaultValue={course.gradingScaleId ?? ""}>
                    <option value="">La predeterminada de la comunidad</option>
                    {scales.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </Field>
              </div>
              <div style={{ alignSelf: "flex-end" }}><SubmitButton variant="quiet">Aplicar</SubmitButton></div>
            </ActionForm>
          </section>
        )}
      </div>

      <section className="panel panel--flush">
        <div className="panel__head" style={{ padding: "16px 20px 0" }}>
          <h2>Libro de notas</h2>
          <span className="small muted">Mejor intento de cada evaluación publicada</span>
        </div>
        {visible.length === 0 ? (
          <EmptyState title="Sin evaluaciones publicadas">Cuando publiques una, aquí verás las notas de cada estudiante.</EmptyState>
        ) : table.length === 0 ? (
          <EmptyState title="Aún no hay estudiantes">Invita estudiantes desde Equipo e invitaciones.</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table gradebook">
              <thead>
                <tr>
                  <th scope="col">Estudiante</th>
                  {visible.map((assessment) => (
                    <th scope="col" key={assessment.id}>
                      <Link className="link" href={`${base}/${assessment.id}`}>{assessment.title}</Link>
                      <small>{assessment.weight > 0 ? `${assessment.weight} %` : "Sin peso"}</small>
                    </th>
                  ))}
                  <th scope="col">Final</th>
                </tr>
              </thead>
              <tbody>
                {table.map(({ student, cells, final, complete }) => (
                  <tr key={student.id}>
                    <th scope="row">
                      <span className="person">
                        <Avatar name={student.user.name} image={student.user.image} size="small" />
                        <span><strong>{student.user.name}</strong><small>{student.user.email}</small></span>
                      </span>
                    </th>
                    {cells.map((cell, index) => (
                      <td key={visible[index].id}>
                        {cell ? (
                          <span className={`grade-pill ${cell.result.passed ? "grade-pill--pass" : "grade-pill--fail"}`} title={`${Math.round(cell.percent ?? 0)} % de logro`}>
                            {cell.result.label}
                          </span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    ))}
                    <td>
                      {final ? (
                        <span className={`grade-pill grade-pill--strong ${final.passed ? "grade-pill--pass" : "grade-pill--fail"}`} title={complete ? "Nota final" : "Promedio a la fecha: faltan evaluaciones"}>
                          {final.label}{!complete && "*"}
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {table.some((row) => row.final && !row.complete) && (
          <p className="small muted" style={{ padding: "0 20px 16px" }}>* Promedio a la fecha: aún faltan evaluaciones por rendir o corregir.</p>
        )}
        {book.truncated && <p className="small muted" style={{ padding: "0 20px 16px" }}>Se muestran los primeros 1.000 estudiantes. Descarga el CSV para ver el resto.</p>}
      </section>
    </>
  );
}
