import { ArrowLeft, CalendarClock, Check, FileText, ListChecks, Repeat, Timer, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { startAttempt, submitAssignment, submitAttempt } from "@/src/actions/assessments";
import { ActionForm } from "@/src/components/action-form";
import { Countdown } from "@/src/components/grading/countdown";
import { Markdown } from "@/src/components/markdown";
import { Field, SubmitButton } from "@/src/components/ui";
import { courseAccess } from "@/src/lib/access";
import { requireMember } from "@/src/lib/auth/guards";
import { getActivePlanIds } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { formatDateTime } from "@/src/lib/format";
import {
  deadlineFor,
  optionsOf,
  publicQuestion,
  seededOrder,
  type Answers,
  type Question,
  type Scores,
} from "@/src/lib/grading/assessment";
import { effectiveScale } from "@/src/lib/grading/data";
import { expireStaleAttempt } from "@/src/lib/grading/expire";
import { gradeFromPercent } from "@/src/lib/grading/scale";

export const metadata: Metadata = { title: "Evaluación" };

export default async function AssessmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; assessmentId: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const { slug, assessmentId } = await params;
  const { sent } = await searchParams;
  const { community, member } = await requireMember(slug);
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, communityId: community.id, status: { in: ["PUBLISHED", "CLOSED"] }, course: { status: "PUBLISHED" } },
    include: { course: true, questions: { orderBy: { position: "asc" } } },
  });
  if (!assessment) notFound();
  const activePlanIds = await getActivePlanIds(member.id);
  if (!courseAccess(assessment.course, { ...member, activePlanIds }).allowed) notFound();

  const open = await prisma.assessmentSubmission.findFirst({
    where: { assessmentId: assessment.id, memberId: member.id, status: "IN_PROGRESS" },
  });
  const expired = open ? await expireStaleAttempt(open.id, community.id, community.locale) : false;
  const inProgress = open && !expired ? open : null;

  const [attempts, scale] = await Promise.all([
    prisma.assessmentSubmission.findMany({
      where: { assessmentId: assessment.id, memberId: member.id, status: { not: "IN_PROGRESS" } },
      orderBy: { attempt: "asc" },
    }),
    effectiveScale(community, assessment.course.gradingScaleId),
  ]);
  const tz = community.timezone;
  const locale = community.locale;
  const quiz = assessment.kind === "QUIZ";
  const questions = assessment.questions as unknown as Question[];
  const now = new Date();
  const notOpenYet = assessment.opensAt !== null && assessment.opensAt > now;
  const pastDue = assessment.dueAt !== null && assessment.dueAt < now;
  const closed = assessment.status === "CLOSED" || pastDue;
  const used = attempts.length + (inProgress ? 1 : 0);
  const graded = attempts.filter((attempt) => attempt.status === "GRADED");
  const best = graded.reduce<(typeof graded)[number] | null>((top, item) => (!top || (item.percent ?? 0) > (top.percent ?? 0) ? item : top), null);
  const bestResult = best ? gradeFromPercent(scale, best.percent ?? 0, locale) : null;
  const courseHref = `/community/${slug}/courses/${assessment.course.slug}`;

  // ---------- Rindiendo ----------
  if (quiz && inProgress) {
    const deadline = deadlineFor(inProgress.startedAt, assessment.timeLimitMinutes);
    const due = assessment.dueAt && (!deadline || assessment.dueAt < deadline) ? assessment.dueAt : deadline;
    const ordered = assessment.shuffleQuestions ? seededOrder(questions, inProgress.id) : questions;
    const formId = `attempt-${inProgress.id}`;
    return (
      <main className="page page--narrow community-page stack">
        <div className="attempt-bar">
          <div>
            <strong>{assessment.title}</strong>
            <span className="small muted">Intento {inProgress.attempt} de {assessment.maxAttempts} · {ordered.length} preguntas</span>
          </div>
          {due && <Countdown deadline={due.toISOString()} formId={formId} />}
        </div>
        <ActionForm action={submitAttempt} id={formId} fields={{ slug, assessmentId: assessment.id, submissionId: inProgress.id }} className="stack" confirm="¿Entregar tus respuestas? No podrás cambiarlas.">
          {ordered.map((raw, index) => {
            const question = publicQuestion(raw);
            const name = `q-${question.id}`;
            return (
              <fieldset className="panel quiz-question quiz-question--card" key={question.id}>
                <legend className="sr-only">Pregunta {index + 1}</legend>
                <div className="row row--between small muted">
                  <span>Pregunta {index + 1}</span>
                  <span>{question.points} {question.points === 1 ? "punto" : "puntos"}</span>
                </div>
                <Markdown>{question.prompt}</Markdown>
                {question.type === "MULTIPLE_CHOICE" && <p className="small muted">Marca todas las que correspondan.</p>}
                {(question.type === "SINGLE_CHOICE" || question.type === "TRUE_FALSE") &&
                  question.options.map((option, optionIndex) => (
                    <label className="check answer-option" key={optionIndex}>
                      <input type="radio" name={name} value={optionIndex} />
                      {option}
                    </label>
                  ))}
                {question.type === "MULTIPLE_CHOICE" &&
                  question.options.map((option, optionIndex) => (
                    <label className="check answer-option" key={optionIndex}>
                      <input type="checkbox" name={name} value={optionIndex} />
                      {option}
                    </label>
                  ))}
                {question.type === "SHORT_ANSWER" && <input name={name} maxLength={500} aria-label={`Respuesta a la pregunta ${index + 1}`} autoComplete="off" />}
                {question.type === "ESSAY" && <textarea name={name} maxLength={20000} aria-label={`Respuesta a la pregunta ${index + 1}`} style={{ minHeight: 160 }} />}
              </fieldset>
            );
          })}
          <div className="row row--between">
            <span className="small muted">Las preguntas sin responder cuentan cero.</span>
            <SubmitButton>Entregar</SubmitButton>
          </div>
        </ActionForm>
      </main>
    );
  }

  // ---------- Portada y resultados ----------
  const justSent = sent ? attempts.find((attempt) => attempt.id === sent) : undefined;
  const assignment = !quiz ? attempts[attempts.length - 1] : undefined;
  const canStart = quiz && !closed && !notOpenYet && used < assessment.maxAttempts;
  // Las respuestas correctas solo se muestran cuando ya no sirven para otro intento.
  const review = assessment.showAnswers && quiz && !canStart ? (justSent ?? attempts[attempts.length - 1]) : undefined;

  return (
    <main className="page page--narrow community-page stack">
      <Link className="meta-button" href={courseHref} style={{ alignSelf: "flex-start" }}>
        <ArrowLeft size={16} aria-hidden /> {assessment.course.title}
      </Link>

      <section className="panel stack">
        <div className="row row--between" style={{ alignItems: "flex-start" }}>
          <div>
            <span className="small muted row" style={{ gap: 6 }}>
              {quiz ? <ListChecks size={15} aria-hidden /> : <FileText size={15} aria-hidden />}
              {quiz ? "Cuestionario" : "Tarea"}
              {assessment.weight > 0 && ` · ${assessment.weight} % de la nota`}
            </span>
            <h1 style={{ marginTop: 4 }}>{assessment.title}</h1>
          </div>
          {bestResult && (
            <div className="grade-hero">
              <span className="small muted">{graded.length > 1 ? "Mejor nota" : "Tu nota"}</span>
              <span className={`grade-pill grade-pill--hero ${bestResult.passed ? "grade-pill--pass" : "grade-pill--fail"}`}>{bestResult.label}</span>
            </div>
          )}
        </div>

        <ul className="assessment-facts">
          {quiz && <li><ListChecks size={15} aria-hidden /> {questions.length} preguntas</li>}
          {quiz && assessment.timeLimitMinutes && <li><Timer size={15} aria-hidden /> {assessment.timeLimitMinutes} minutos</li>}
          {quiz && <li><Repeat size={15} aria-hidden /> {used} de {assessment.maxAttempts} {assessment.maxAttempts === 1 ? "intento" : "intentos"}</li>}
          {assessment.opensAt && notOpenYet && <li><CalendarClock size={15} aria-hidden /> Abre el {formatDateTime(assessment.opensAt, tz, locale)}</li>}
          {assessment.dueAt && <li><CalendarClock size={15} aria-hidden /> {pastDue ? "Cerró" : "Cierra"} el {formatDateTime(assessment.dueAt, tz, locale)}</li>}
        </ul>

        {assessment.instructions && <Markdown>{assessment.instructions}</Markdown>}

        {justSent && justSent.status === "SUBMITTED" && (
          <p className="notice notice--ok">Entregado. Tu docente debe revisar algunas respuestas; te avisaremos cuando tengas nota.</p>
        )}
        {justSent && justSent.status === "GRADED" && (
          <p className="notice notice--ok">Entregado. Obtuviste {Math.round(justSent.percent ?? 0)} % de logro.</p>
        )}
        {expired && <p className="notice notice--info">Se agotó el tiempo de tu intento y lo cerramos con lo que alcanzaste a entregar.</p>}

        {quiz && (
          canStart ? (
            <ActionForm action={startAttempt} fields={{ slug, assessmentId: assessment.id }} confirm={assessment.timeLimitMinutes ? `Tendrás ${assessment.timeLimitMinutes} minutos desde que empieces. ¿Comenzar?` : undefined}>
              <SubmitButton>{used === 0 ? "Comenzar" : "Nuevo intento"}</SubmitButton>
            </ActionForm>
          ) : notOpenYet ? (
            <p className="notice notice--info">Esta evaluación aún no abre.</p>
          ) : closed ? (
            <p className="notice notice--info">Esta evaluación ya cerró.</p>
          ) : (
            <p className="notice notice--info">Ya usaste todos tus intentos.</p>
          )
        )}
      </section>

      {!quiz && (
        <section className="panel stack">
          <h2>Tu entrega</h2>
          {assignment?.status === "GRADED" ? (
            <>
              {assignment.text && <div className="answer-text"><Markdown>{assignment.text}</Markdown></div>}
              {assignment.linkUrl && <a className="link" href={assignment.linkUrl} target="_blank" rel="noopener noreferrer nofollow">{assignment.linkUrl}</a>}
              <p className="small muted">Puntaje: {assignment.points} de {assignment.maxPoints}</p>
            </>
          ) : closed || notOpenYet ? (
            <>
              {assignment?.text && <div className="answer-text"><Markdown>{assignment.text}</Markdown></div>}
              <p className="notice notice--info">{notOpenYet ? "La entrega aún no abre." : assignment ? "El plazo cerró. Tu docente revisará tu entrega." : "El plazo de entrega cerró."}</p>
            </>
          ) : (
            <ActionForm action={submitAssignment} fields={{ slug, assessmentId: assessment.id }} className="stack">
              {assignment && <p className="notice notice--ok">Entrega recibida ({assignment.submittedAt ? formatDateTime(assignment.submittedAt, tz, locale) : "—"}). Puedes cambiarla hasta que la califiquen.</p>}
              <Field label="Respuesta" hint="Admite Markdown.">
                <textarea name="text" defaultValue={assignment?.text ?? ""} maxLength={20000} style={{ minHeight: 200 }} />
              </Field>
              <Field label="Enlace (opcional)" hint="Drive, GitHub, Canva u otro, con acceso para tu docente.">
                <input name="linkUrl" type="url" defaultValue={assignment?.linkUrl ?? ""} placeholder="https://" />
              </Field>
              <div><SubmitButton>{assignment ? "Actualizar entrega" : "Entregar"}</SubmitButton></div>
            </ActionForm>
          )}
          {assignment?.feedback && (
            <div className="feedback-box"><strong>Comentario de tu docente</strong><Markdown>{assignment.feedback}</Markdown></div>
          )}
        </section>
      )}

      {quiz && attempts.length > 0 && (
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>Tus intentos</h2>
          {attempts.map((attempt) => {
            const result = attempt.status === "GRADED" ? gradeFromPercent(scale, attempt.percent ?? 0, locale) : null;
            return (
              <div className="task-row" key={attempt.id}>
                <span>
                  Intento {attempt.attempt}
                  <span className="small muted"> · {attempt.submittedAt ? formatDateTime(attempt.submittedAt, tz, locale) : ""}</span>
                  {attempt.late && <span className="tag tag--danger" style={{ marginLeft: 6 }}>Fuera de tiempo</span>}
                </span>
                {result ? (
                  <span className={`grade-pill ${result.passed ? "grade-pill--pass" : "grade-pill--fail"}`}>{result.label}</span>
                ) : (
                  <span className="tag tag--copper">En revisión</span>
                )}
              </div>
            );
          })}
          {attempts.some((attempt) => attempt.feedback) && (
            <div className="feedback-box" style={{ marginTop: 12 }}>
              <strong>Comentario de tu docente</strong>
              <Markdown>{[...attempts].reverse().find((attempt) => attempt.feedback)!.feedback!}</Markdown>
            </div>
          )}
        </section>
      )}

      {review && (
        <section className="panel stack">
          <h2>Revisión del intento {review.attempt}</h2>
          <ol className="question-list">
            {questions.map((question, index) => {
              const answers = (review.answers ?? {}) as Answers;
              const scores = (review.scores ?? {}) as Scores;
              const options = optionsOf(question);
              const correct = (question.correct as (number | string)[]) ?? [];
              const given = answers[question.id];
              const chosen = Array.isArray(given) ? given : typeof given === "number" ? [given] : [];
              const score = scores[question.id];
              return (
                <li className="question-card" key={question.id}>
                  <div className="row row--between small muted">
                    <span>Pregunta {index + 1}</span>
                    <span>{score !== undefined ? `${score} de ${question.points}` : "En revisión"}</span>
                  </div>
                  <Markdown>{question.prompt}</Markdown>
                  {options.length > 0 && (
                    <ul className="answer-key">
                      {options.map((option, optionIndex) => (
                        <li key={optionIndex} data-correct={correct.includes(optionIndex) || undefined} data-wrong={(chosen.includes(optionIndex) && !correct.includes(optionIndex)) || undefined}>
                          {correct.includes(optionIndex) ? <Check size={14} aria-label="Correcta" /> : chosen.includes(optionIndex) ? <X size={14} aria-label="Incorrecta" /> : null}
                          {option}
                          {chosen.includes(optionIndex) && <span className="small muted"> (tu respuesta)</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {question.type === "SHORT_ANSWER" && (
                    <p className="small">Tu respuesta: <strong>{String(given ?? "—")}</strong> · Aceptadas: {(correct as string[]).join(", ")}</p>
                  )}
                  {question.type === "ESSAY" && given && <div className="answer-text"><Markdown>{String(given)}</Markdown></div>}
                  {question.explanation && <p className="small feedback-inline">{question.explanation}</p>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </main>
  );
}
