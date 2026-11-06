import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { completeLesson, submitQuiz } from "@/src/actions/learning";
import { ActionForm } from "@/src/components/action-form";
import { LessonNav } from "@/src/components/lesson-nav";
import { Markdown } from "@/src/components/markdown";
import { SubmitButton } from "@/src/components/ui";
import { requireMember } from "@/src/lib/auth/guards";
import { getCourseForViewer } from "@/src/lib/courses";
import { prisma } from "@/src/lib/db";
import { videoEmbedUrl } from "@/src/lib/video";

export const metadata: Metadata = { title: "Lección" };

export default async function LessonPage({
  params,
}: {
  params: Promise<{ slug: string; courseSlug: string; lessonSlug: string }>;
}) {
  const { slug, courseSlug, lessonSlug } = await params;
  const { member } = await requireMember(slug);
  const data = await getCourseForViewer(member, courseSlug);
  if (!data) notFound();
  const { course, access, completed, lessons } = data;
  const base = `/community/${slug}/courses/${course.slug}`;
  if (!access.allowed) redirect(base);

  const summary = lessons.find((item) => item.slug === lessonSlug);
  if (!summary) notFound();
  const lesson = await prisma.lesson.findUniqueOrThrow({
    where: { id: summary.id },
    include: {
      quiz: {
        include: {
          // `correctIndex` queda fuera a propósito: esta consulta alimenta el HTML.
          questions: { orderBy: { position: "asc" }, select: { id: true, prompt: true, options: true } },
          attempts: { where: { memberId: member.id }, orderBy: { createdAt: "desc" }, take: 1 },
        },
      },
    },
  });

  const index = lessons.findIndex((item) => item.id === lesson.id);
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  const done = completed.has(lesson.id);
  const embed = videoEmbedUrl(lesson.videoUrl);
  const quiz = lesson.quiz && lesson.quiz.questions.length > 0 ? lesson.quiz : null;
  const passed = quiz?.attempts.some((attempt) => attempt.passed)
    || (quiz && (await prisma.quizAttempt.count({ where: { quizId: quiz.id, memberId: member.id, passed: true } })) > 0);

  return (
    <main className="page community-page">
      <div className="lesson-layout">
        <LessonNav base={base} modules={course.modules} completed={completed} />
        <article className="stack">
          <div>
            <Link className="link small" href={base}>{course.title}</Link>
            <h1 style={{ marginTop: 4 }}>{lesson.title}</h1>
          </div>

          {embed ? (
            <iframe
              className="video-frame"
              src={embed}
              title={`Video: ${lesson.title}`}
              loading="lazy"
              allow="fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            lesson.videoUrl && (
              <a className="link" href={lesson.videoUrl} target="_blank" rel="noopener noreferrer">Abrir el video de la lección</a>
            )
          )}

          {lesson.body && <div className="panel"><Markdown>{lesson.body}</Markdown></div>}

          {quiz && (
            <section className="panel">
              <h2 style={{ marginBottom: 4 }}>Cuestionario</h2>
              <p className="small muted" style={{ marginBottom: 14 }}>Necesitas {quiz.passPercent}% para aprobar.</p>
              {passed ? (
                <p className="notice notice--ok">Ya aprobaste este cuestionario.</p>
              ) : (
                <ActionForm action={submitQuiz} fields={{ slug, lessonId: lesson.id }}>
                  {quiz.questions.map((question) => (
                    <fieldset className="quiz-question" key={question.id}>
                      <legend>{question.prompt}</legend>
                      {(question.options as string[]).map((option, optionIndex) => (
                        <label className="check" key={optionIndex}>
                          <input type="radio" name={`q-${question.id}`} value={optionIndex} required />
                          {option}
                        </label>
                      ))}
                    </fieldset>
                  ))}
                  <SubmitButton>Enviar respuestas</SubmitButton>
                </ActionForm>
              )}
            </section>
          )}

          <div className="row row--between">
            {previous ? (
              <Link className="button button--quiet" href={`${base}/${previous.slug}`}>
                <ArrowLeft size={16} aria-hidden /> Anterior
              </Link>
            ) : <span />}
            <div className="row">
              {done ? (
                <span className="tag tag--ok"><CheckCircle2 size={14} aria-hidden /> Completada</span>
              ) : (
                <ActionForm action={completeLesson} fields={{ slug, lessonId: lesson.id }} quiet>
                  <SubmitButton>Marcar como completada</SubmitButton>
                </ActionForm>
              )}
              {next && (
                <Link className="button button--quiet" href={`${base}/${next.slug}`}>
                  Siguiente <ArrowRight size={16} aria-hidden />
                </Link>
              )}
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
