import { ArrowDown, ArrowLeft, ArrowUp, Check, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  deleteAssessment,
  deleteAssessmentQuestion,
  duplicateAssessment,
  moveAssessmentQuestion,
  setAssessmentStatus,
  updateAssessment,
} from "@/src/actions/grading";
import { ActionForm } from "@/src/components/action-form";
import { QuestionBuilder } from "@/src/components/grading/question-builder";
import { Markdown } from "@/src/components/markdown";
import { Avatar, EmptyState, Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { utcToZonedInput } from "@/src/lib/dates";
import { prisma } from "@/src/lib/db";
import { formatDateTime } from "@/src/lib/format";
import { assessmentStatusLabels, optionsOf, questionTypeLabels, totalPoints } from "@/src/lib/grading/assessment";
import { effectiveScale } from "@/src/lib/grading/data";
import { gradeFromPercent } from "@/src/lib/grading/scale";

export const metadata: Metadata = { title: "Editar evaluación" };

const submissionLabels = { IN_PROGRESS: "Rindiendo", SUBMITTED: "Por corregir", GRADED: "Calificada" } as const;

export default async function AssessmentEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; courseId: string; assessmentId: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { slug, courseId, assessmentId } = await params;
  const { view } = await searchParams;
  const { community, member } = await requirePagePermission(slug, "grades.grade");
  const canManage = can(member.role, "grades.manage");
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, courseId, communityId: community.id },
    include: { course: true, questions: { orderBy: { position: "asc" } } },
  });
  if (!assessment) notFound();
  const onlyPending = view !== "all";
  const [submissions, attemptCount, pendingCount, scale] = await Promise.all([
    prisma.assessmentSubmission.findMany({
      where: { assessmentId: assessment.id, ...(onlyPending ? { status: "SUBMITTED" } : {}) },
      include: { member: { include: { user: { select: { name: true, email: true, image: true } } } } },
      orderBy: [{ submittedAt: "asc" }, { startedAt: "asc" }],
      take: 300,
    }),
    prisma.assessmentSubmission.count({ where: { assessmentId: assessment.id } }),
    prisma.assessmentSubmission.count({ where: { assessmentId: assessment.id, status: "SUBMITTED" } }),
    effectiveScale(community, assessment.course.gradingScaleId),
  ]);
  const locked = attemptCount > 0;
  const quiz = assessment.kind === "QUIZ";
  const base = `/community/${slug}/admin/grading/${courseId}`;
  const here = `${base}/${assessment.id}`;
  const tz = community.timezone;

  return (
    <>
      <Link className="meta-button" href={base} style={{ marginBottom: 10 }}>
        <ArrowLeft size={16} aria-hidden /> {assessment.course.title}
      </Link>
      <PageHeading title={assessment.title} description={`${quiz ? "Cuestionario" : "Tarea"} · ${assessmentStatusLabels[assessment.status]}`}>
        {canManage && assessment.status !== "PUBLISHED" && (
          <ActionForm action={setAssessmentStatus} fields={{ slug, assessmentId: assessment.id, status: "PUBLISHED" }}>
            <SubmitButton>{assessment.status === "CLOSED" ? "Reabrir" : "Publicar"}</SubmitButton>
          </ActionForm>
        )}
        {canManage && assessment.status === "PUBLISHED" && (
          <ActionForm action={setAssessmentStatus} fields={{ slug, assessmentId: assessment.id, status: "CLOSED" }} confirm="Nadie podrá rendirla ni entregar. ¿Cerrar?">
            <SubmitButton variant="quiet">Cerrar</SubmitButton>
          </ActionForm>
        )}
        {canManage && (
          <ActionForm action={duplicateAssessment} fields={{ slug, assessmentId: assessment.id }} quiet>
            <SubmitButton variant="quiet">Duplicar</SubmitButton>
          </ActionForm>
        )}
      </PageHeading>

      <div className="two-col" style={{ marginBottom: 20 }}>
        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Ajustes</h2>
          <ActionForm action={updateAssessment} fields={{ slug, assessmentId: assessment.id }} className="stack">
            <fieldset className="form-fieldset stack" disabled={!canManage}>
              <Field label="Título"><input name="title" defaultValue={assessment.title} required minLength={3} maxLength={120} /></Field>
              <Field label="Instrucciones" hint="Admite Markdown. El estudiante las lee antes de empezar.">
                <textarea name="instructions" defaultValue={assessment.instructions} maxLength={10000} />
              </Field>
              <div className="form-grid">
                <Field label="Ponderación (%)" hint="Peso en la nota final del curso.">
                  <input name="weight" type="number" min={0} max={100} step="any" defaultValue={assessment.weight} required />
                </Field>
                {quiz ? (
                  <Field label="Puntaje total" hint="Suma de las preguntas.">
                    <input value={totalPoints(assessment.questions)} readOnly aria-readonly />
                  </Field>
                ) : (
                  <Field label="Puntaje total">
                    <input name="maxPoints" type="number" min={1} max={10000} step="any" defaultValue={assessment.maxPoints} required />
                  </Field>
                )}
                <Field label="Abre" hint={`Hora de ${tz}.`}>
                  <input name="opensAt" type="datetime-local" defaultValue={utcToZonedInput(assessment.opensAt, tz)} />
                </Field>
                <Field label="Cierra">
                  <input name="dueAt" type="datetime-local" defaultValue={utcToZonedInput(assessment.dueAt, tz)} />
                </Field>
                {quiz && (
                  <>
                    <Field label="Tiempo límite (min)" hint="Vacío: sin límite.">
                      <input name="timeLimitMinutes" type="number" min={1} max={600} defaultValue={assessment.timeLimitMinutes ?? ""} />
                    </Field>
                    <Field label="Intentos permitidos" hint="Cuenta el mejor.">
                      <input name="maxAttempts" type="number" min={1} max={20} defaultValue={assessment.maxAttempts} required />
                    </Field>
                  </>
                )}
              </div>
              {quiz && (
                <label className="check">
                  <input type="checkbox" name="shuffleQuestions" defaultChecked={assessment.shuffleQuestions} />
                  Mezclar el orden de las preguntas en cada intento
                </label>
              )}
              {quiz && (
                <label className="check">
                  <input type="checkbox" name="showAnswers" defaultChecked={assessment.showAnswers} />
                  Mostrar las respuestas correctas cuando el estudiante ya no tenga intentos
                </label>
              )}
              {!quiz && <input type="hidden" name="maxAttempts" value="1" />}
              {!quiz && <input type="hidden" name="timeLimitMinutes" value="" />}
              {canManage && <div><SubmitButton>Guardar ajustes</SubmitButton></div>}
            </fieldset>
          </ActionForm>
        </section>

        {quiz ? (
          <section className="panel stack">
            <div className="panel__head" style={{ marginBottom: 0 }}>
              <h2>Preguntas</h2>
              <span className="small muted">{assessment.questions.length} · {totalPoints(assessment.questions)} puntos</span>
            </div>
            {locked && (
              <p className="notice notice--info">Ya hay intentos rendidos, así que las preguntas quedaron fijas. Para cambiarlas, duplica la evaluación.</p>
            )}
            {assessment.questions.length === 0 && <p className="small muted">Agrega preguntas para poder publicar.</p>}
            <ol className="question-list">
              {assessment.questions.map((question, index) => {
                const options = optionsOf(question);
                const correct = (question.correct as (number | string)[]) ?? [];
                return (
                  <li className="question-card" key={question.id}>
                    <div className="row row--between" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
                      <div style={{ minWidth: 0 }}>
                        <span className="small muted">{questionTypeLabels[question.type]} · {question.points} {question.points === 1 ? "punto" : "puntos"}</span>
                        <Markdown>{question.prompt}</Markdown>
                      </div>
                      {canManage && !locked && (
                        <span className="row" style={{ flexWrap: "nowrap", gap: 2 }}>
                          {index > 0 && (
                            <ActionForm action={moveAssessmentQuestion} fields={{ slug, questionId: question.id, direction: "up" }} quiet>
                              <button className="icon-button" type="submit" aria-label={`Subir la pregunta ${index + 1}`}><ArrowUp size={15} aria-hidden /></button>
                            </ActionForm>
                          )}
                          {index < assessment.questions.length - 1 && (
                            <ActionForm action={moveAssessmentQuestion} fields={{ slug, questionId: question.id, direction: "down" }} quiet>
                              <button className="icon-button" type="submit" aria-label={`Bajar la pregunta ${index + 1}`}><ArrowDown size={15} aria-hidden /></button>
                            </ActionForm>
                          )}
                          <ActionForm action={deleteAssessmentQuestion} fields={{ slug, questionId: question.id }} confirm="¿Eliminar esta pregunta?" quiet>
                            <button className="icon-button" type="submit" aria-label={`Eliminar la pregunta ${index + 1}`}><Trash2 size={15} aria-hidden /></button>
                          </ActionForm>
                        </span>
                      )}
                    </div>
                    {options.length > 0 && (
                      <ul className="answer-key">
                        {options.map((option, optionIndex) => (
                          <li key={optionIndex} data-correct={correct.includes(optionIndex) || undefined}>
                            {correct.includes(optionIndex) && <Check size={14} aria-label="Correcta" />}
                            {option}
                          </li>
                        ))}
                      </ul>
                    )}
                    {question.type === "SHORT_ANSWER" && (
                      <p className="small"><span className="muted">Acepta:</span> {(correct as string[]).join(" · ")}</p>
                    )}
                    {question.type === "ESSAY" && <p className="small muted">Corrección manual.</p>}
                  </li>
                );
              })}
            </ol>
            {canManage && !locked && (
              <>
                <hr className="divider" />
                <h3>Nueva pregunta</h3>
                <QuestionBuilder slug={slug} assessmentId={assessment.id} />
              </>
            )}
          </section>
        ) : (
          <section className="panel stack">
            <h2>Cómo funciona una tarea</h2>
            <p className="small muted">
              El estudiante entrega un texto, un enlace (Drive, GitHub, Canva) o ambos, y puede cambiar su entrega hasta que la califiques.
              Tú asignas un puntaje sobre {assessment.maxPoints} y la nota sale de la escala del curso.
            </p>
            {assessment.instructions && (
              <div className="panel" style={{ background: "var(--raised)" }}><Markdown>{assessment.instructions}</Markdown></div>
            )}
          </section>
        )}
      </div>

      <section className="panel panel--flush">
        <div className="panel__head" style={{ padding: "16px 20px 0" }}>
          <h2>Entregas</h2>
          <nav className="tabs" style={{ margin: 0 }} aria-label="Filtrar entregas">
            <Link href={here} aria-current={onlyPending ? "page" : undefined}>Por corregir ({pendingCount})</Link>
            <Link href={`${here}?view=all`} aria-current={!onlyPending ? "page" : undefined}>Todas ({attemptCount})</Link>
          </nav>
        </div>
        {submissions.length === 0 ? (
          <EmptyState title={onlyPending ? "Nada por corregir" : "Aún no hay entregas"}>
            {onlyPending ? "Las entregas que necesiten tu revisión aparecerán aquí." : "Cuando tus estudiantes rindan esta evaluación, las verás aquí."}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Estudiante</th>
                  {quiz && <th scope="col">Intento</th>}
                  <th scope="col">Entregó</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Nota</th>
                  <th scope="col"><span className="sr-only">Acción</span></th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((submission) => {
                  const result = submission.status === "GRADED" ? gradeFromPercent(scale, submission.percent ?? 0, community.locale) : null;
                  return (
                    <tr key={submission.id}>
                      <td>
                        <span className="person">
                          <Avatar name={submission.member.user.name} image={submission.member.user.image} size="small" />
                          <span><strong>{submission.member.user.name}</strong><small>{submission.member.user.email}</small></span>
                        </span>
                      </td>
                      {quiz && <td>{submission.attempt}</td>}
                      <td className="small">
                        {submission.submittedAt ? formatDateTime(submission.submittedAt, tz, community.locale) : "—"}
                        {submission.late && <span className="tag tag--danger" style={{ marginLeft: 6 }}>Fuera de plazo</span>}
                      </td>
                      <td><span className={`tag${submission.status === "SUBMITTED" ? " tag--copper" : ""}`}>{submissionLabels[submission.status]}</span></td>
                      <td>{result ? <span className={`grade-pill ${result.passed ? "grade-pill--pass" : "grade-pill--fail"}`}>{result.label}</span> : <span className="muted">—</span>}</td>
                      <td>
                        {submission.status !== "IN_PROGRESS" && (
                          <Link className="button button--quiet button--small" href={`${here}/${submission.id}`}>
                            {submission.status === "SUBMITTED" ? "Corregir" : "Ver"}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canManage && (
        <section className="panel danger-zone" style={{ marginTop: 20 }}>
          <ActionForm
            action={deleteAssessment}
            fields={{ slug, assessmentId: assessment.id }}
            confirm={locked ? `Se borrarán ${attemptCount} intentos y sus notas. Esto no se puede deshacer. ¿Eliminar?` : "¿Eliminar esta evaluación?"}
            className="row row--between"
          >
            <span className="small muted">{locked ? "Eliminarla borra también todos los intentos y sus notas." : "Aún nadie la ha rendido."}</span>
            <SubmitButton variant="danger">Eliminar evaluación</SubmitButton>
          </ActionForm>
        </section>
      )}
    </>
  );
}
