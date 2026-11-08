import { ArrowLeft, Check, ExternalLink, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { gradeSubmission } from "@/src/actions/grading";
import { ActionForm } from "@/src/components/action-form";
import { Markdown } from "@/src/components/markdown";
import { Avatar, Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { formatDateTime } from "@/src/lib/format";
import { optionsOf, questionTypeLabels, type Answers, type Scores } from "@/src/lib/grading/assessment";
import { effectiveScale } from "@/src/lib/grading/data";
import { gradeFromPercent } from "@/src/lib/grading/scale";

export const metadata: Metadata = { title: "Corregir entrega" };

function AnswerView({ type, options, answer }: { type: string; options: string[]; answer: Answers[string] | undefined }) {
  if (answer === undefined || answer === "") return <p className="muted small">Sin respuesta.</p>;
  if (type === "SHORT_ANSWER" || type === "ESSAY") {
    return <div className="answer-text">{type === "ESSAY" ? <Markdown>{String(answer)}</Markdown> : String(answer)}</div>;
  }
  const chosen = Array.isArray(answer) ? answer : [answer as number];
  return <p className="small">Marcó: <strong>{chosen.map((index) => options[index] ?? "?").join(" · ")}</strong></p>;
}

export default async function GradeSubmissionPage({
  params,
}: {
  params: Promise<{ slug: string; courseId: string; assessmentId: string; submissionId: string }>;
}) {
  const { slug, courseId, assessmentId, submissionId } = await params;
  const { community } = await requirePagePermission(slug, "grades.grade");
  const submission = await prisma.assessmentSubmission.findFirst({
    where: { id: submissionId, assessmentId, assessment: { communityId: community.id, courseId } },
    include: {
      assessment: { include: { course: true, questions: { orderBy: { position: "asc" } } } },
      member: { include: { user: { select: { name: true, email: true, image: true } } } },
      gradedBy: { include: { user: { select: { name: true } } } },
    },
  });
  if (!submission || submission.status === "IN_PROGRESS") notFound();
  const { assessment } = submission;
  const scale = await effectiveScale(community, assessment.course.gradingScaleId);
  const result = submission.status === "GRADED" ? gradeFromPercent(scale, submission.percent ?? 0, community.locale) : null;
  const answers = (submission.answers ?? {}) as Answers;
  const scores = (submission.scores ?? {}) as Scores;
  const back = `/community/${slug}/admin/grading/${courseId}/${assessmentId}`;
  const quiz = assessment.kind === "QUIZ";

  return (
    <>
      <Link className="meta-button" href={back} style={{ marginBottom: 10 }}>
        <ArrowLeft size={16} aria-hidden /> {assessment.title}
      </Link>
      <PageHeading title={submission.member.user.name} description={`${quiz ? `Intento ${submission.attempt} · ` : ""}entregó ${submission.submittedAt ? formatDateTime(submission.submittedAt, community.timezone, community.locale) : "—"}`}>
        {submission.late && <span className="tag tag--danger">Fuera de plazo</span>}
        {result && <span className={`grade-pill grade-pill--strong ${result.passed ? "grade-pill--pass" : "grade-pill--fail"}`}>{result.label}</span>}
      </PageHeading>

      <ActionForm action={gradeSubmission} fields={{ slug, submissionId: submission.id }} className="stack stack--wide">
        {quiz ? (
          <section className="panel stack">
            <div className="person">
              <Avatar name={submission.member.user.name} image={submission.member.user.image} size="small" />
              <span><strong>{submission.member.user.name}</strong><small>{submission.member.user.email}</small></span>
            </div>
            <ol className="question-list">
              {assessment.questions.map((question, index) => {
                const options = optionsOf(question);
                const correct = (question.correct as (number | string)[]) ?? [];
                const auto = question.type !== "ESSAY";
                const score = scores[question.id];
                const full = score !== undefined && score >= question.points;
                return (
                  <li className="question-card" key={question.id}>
                    <div className="row row--between" style={{ alignItems: "flex-start" }}>
                      <span className="small muted">{index + 1}. {questionTypeLabels[question.type]}</span>
                      {auto && score !== undefined && (
                        <span className={`tag ${full ? "tag--ok" : score > 0 ? "tag--copper" : "tag--danger"}`}>
                          {full ? <Check size={13} aria-hidden /> : score === 0 ? <X size={13} aria-hidden /> : null}
                          Automático
                        </span>
                      )}
                    </div>
                    <Markdown>{question.prompt}</Markdown>
                    <AnswerView type={question.type} options={options} answer={answers[question.id]} />
                    {options.length > 0 && (
                      <p className="small muted">Correcta: {options.filter((_, i) => correct.includes(i)).join(" · ")}</p>
                    )}
                    {question.type === "SHORT_ANSWER" && (
                      <p className="small muted">Aceptadas: {(correct as string[]).join(" · ")}</p>
                    )}
                    <label className="score-input">
                      <span>Puntaje</span>
                      <input
                        name={`score-${question.id}`}
                        type="number"
                        min={0}
                        max={question.points}
                        step="any"
                        defaultValue={score ?? ""}
                        required={!auto}
                        aria-label={`Puntaje de la pregunta ${index + 1}`}
                      />
                      <span className="muted">/ {question.points}</span>
                    </label>
                  </li>
                );
              })}
            </ol>
            <p className="small muted">Los puntajes automáticos se pueden ajustar, por ejemplo si una respuesta corta es correcta pero está escrita distinto.</p>
          </section>
        ) : (
          <section className="panel stack">
            <h2>Entrega</h2>
            {submission.text ? <div className="answer-text"><Markdown>{submission.text}</Markdown></div> : <p className="muted small">Sin texto.</p>}
            {submission.linkUrl && (
              <a className="button button--quiet" href={submission.linkUrl} target="_blank" rel="noopener noreferrer nofollow" style={{ alignSelf: "flex-start" }}>
                <ExternalLink size={16} aria-hidden /> Abrir enlace entregado
              </a>
            )}
            <label className="score-input">
              <span>Puntaje obtenido</span>
              <input name="points" type="number" min={0} max={assessment.maxPoints} step="any" defaultValue={submission.points ?? ""} required />
              <span className="muted">/ {assessment.maxPoints}</span>
            </label>
          </section>
        )}

        <section className="panel stack">
          <Field label="Retroalimentación para el estudiante" hint="La verá junto a su nota.">
            <textarea name="feedback" defaultValue={submission.feedback ?? ""} maxLength={5000} />
          </Field>
          <div className="row">
            <SubmitButton>{submission.status === "GRADED" ? "Actualizar nota" : "Calificar"}</SubmitButton>
            {submission.gradedBy && submission.gradedAt && (
              <span className="small muted">
                Calificó {submission.gradedBy.user.name} el {formatDateTime(submission.gradedAt, community.timezone, community.locale)}
              </span>
            )}
          </div>
        </section>
      </ActionForm>
    </>
  );
}
