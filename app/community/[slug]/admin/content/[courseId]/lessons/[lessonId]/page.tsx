import { ArrowLeft, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { addQuestion, deleteLesson, deleteQuestion, saveQuizSettings, updateLesson } from "@/src/actions/admin-content";
import { ActionForm } from "@/src/components/action-form";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";

export const metadata: Metadata = { title: "Editar lección" };

export default async function LessonEditorPage({
  params,
}: {
  params: Promise<{ slug: string; courseId: string; lessonId: string }>;
}) {
  const { slug, courseId, lessonId } = await params;
  const { community } = await requirePagePermission(slug, "content.manage_courses");
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, courseId, course: { communityId: community.id } },
    include: { quiz: { include: { questions: { orderBy: { position: "asc" } } } } },
  });
  if (!lesson) notFound();

  return (
    <>
      <Link className="meta-button" href={`/community/${slug}/admin/content/${courseId}`} style={{ marginBottom: 10 }}>
        <ArrowLeft size={16} aria-hidden /> Volver al curso
      </Link>
      <PageHeading title={lesson.title}>
        <ActionForm action={deleteLesson} fields={{ slug, lessonId: lesson.id }} confirm="¿Eliminar esta lección y el progreso asociado?" quiet>
          <SubmitButton variant="danger">Eliminar lección</SubmitButton>
        </ActionForm>
      </PageHeading>
      <div className="stack stack--wide">
        <section className="panel">
          <ActionForm action={updateLesson} fields={{ slug, lessonId: lesson.id }} className="stack">
            <Field label="Título"><input name="title" defaultValue={lesson.title} required /></Field>
            <div className="form-grid">
              <Field label="Video" hint="Enlace de YouTube o Vimeo.">
                <input name="videoUrl" type="url" defaultValue={lesson.videoUrl ?? ""} />
              </Field>
              <Field label="Duración en minutos">
                <input name="durationMinutes" type="number" min={0} max={1000} defaultValue={lesson.durationMinutes ?? ""} />
              </Field>
            </div>
            <Field label="Contenido" hint="Admite Markdown: **negrita**, listas y enlaces.">
              <textarea name="body" defaultValue={lesson.body} style={{ minHeight: 260 }} />
            </Field>
            <label className="check">
              <input type="checkbox" name="published" defaultChecked={lesson.published} />
              Publicar esta lección
            </label>
            <div><SubmitButton>Guardar lección</SubmitButton></div>
          </ActionForm>
        </section>

        <section className="panel stack">
          <div>
            <h2>Cuestionario</h2>
            <p className="small muted">Si agregas preguntas, hay que aprobarlo para completar la lección.</p>
          </div>
          <ActionForm action={saveQuizSettings} fields={{ slug, lessonId: lesson.id }} className="row">
            <div style={{ width: 170 }}>
              <Field label="Puntaje para aprobar (%)">
                <input name="passPercent" type="number" min={0} max={100} defaultValue={lesson.quiz?.passPercent ?? 70} />
              </Field>
            </div>
            <div style={{ alignSelf: "flex-end" }}><SubmitButton variant="quiet">Guardar</SubmitButton></div>
          </ActionForm>

          {lesson.quiz?.questions.map((question, index) => (
            <div className="task-row" key={question.id}>
              <div>
                <strong>{index + 1}. {question.prompt}</strong>
                <p className="small muted">
                  {(question.options as string[]).map((option, optionIndex) => (
                    <span key={optionIndex} style={optionIndex === question.correctIndex ? { color: "var(--ok)", fontWeight: 700 } : undefined}>
                      {optionIndex > 0 && " · "}{option}
                    </span>
                  ))}
                </p>
              </div>
              <ActionForm action={deleteQuestion} fields={{ slug, questionId: question.id }} confirm="¿Eliminar esta pregunta?" quiet>
                <button className="icon-button" type="submit" aria-label="Eliminar pregunta"><Trash2 size={16} aria-hidden /></button>
              </ActionForm>
            </div>
          ))}

          <ActionForm action={addQuestion} fields={{ slug, lessonId: lesson.id }} className="stack" resetOnSuccess>
            <Field label="Pregunta nueva"><input name="prompt" required /></Field>
            <div className="form-grid">
              {[0, 1, 2, 3].map((index) => (
                <label className="check" key={index}>
                  <input type="radio" name="correct" value={index} aria-label={`Marcar respuesta ${index + 1} como correcta`} required />
                  <input name={`option${index}`} placeholder={`Respuesta ${index + 1}`} aria-label={`Respuesta ${index + 1}`} />
                </label>
              ))}
            </div>
            <p className="small muted">Marca a la izquierda la respuesta correcta.</p>
            <div><SubmitButton variant="quiet">Agregar pregunta</SubmitButton></div>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
