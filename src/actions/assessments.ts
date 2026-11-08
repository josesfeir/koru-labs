"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { courseAccess } from "@/src/lib/access";
import { requireMember } from "@/src/lib/auth/guards";
import { getActivePlanIds } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { awardXp } from "@/src/lib/gamification/award";
import {
  answersFromForm,
  DEADLINE_GRACE_MS,
  deadlineFor,
  scoreAnswers,
  sumScores,
  totalPoints,
  type Question,
} from "@/src/lib/grading/assessment";
import { effectiveScale, gradeFields } from "@/src/lib/grading/data";
import { optionalHttpsUrl } from "@/src/lib/validation";

/** Evaluación publicada de un curso al que el estudiante tiene acceso. */
async function loadForStudent(slug: string, assessmentId: string) {
  const context = await requireMember(slug);
  const assessment = await prisma.assessment.findFirst({
    where: {
      id: assessmentId,
      communityId: context.community.id,
      status: { in: ["PUBLISHED", "CLOSED"] },
      course: { status: "PUBLISHED" },
    },
    include: { course: true, questions: { orderBy: { position: "asc" } } },
  });
  if (!assessment) throw new UserError("Esta evaluación ya no está disponible.");
  const activePlanIds = await getActivePlanIds(context.member.id);
  if (!courseAccess(assessment.course, { ...context.member, activePlanIds }).allowed) {
    throw new UserError("Aún no tienes acceso a este curso.");
  }
  return { ...context, assessment };
}

function assertOpen(assessment: { status: string; opensAt: Date | null; dueAt: Date | null }, now = new Date()) {
  if (assessment.status === "CLOSED") throw new UserError("Esta evaluación ya cerró.");
  if (assessment.opensAt && assessment.opensAt > now) throw new UserError("Esta evaluación todavía no abre.");
  if (assessment.dueAt && assessment.dueAt < now) throw new UserError("El plazo de esta evaluación ya venció.");
}

export async function startAttempt(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), assessmentId: z.string() }).parse(fields(formData));
    const { member, assessment } = await loadForStudent(data.slug, data.assessmentId);
    if (assessment.kind !== "QUIZ") throw new UserError("Las tareas se entregan con el formulario de entrega.");
    const href = `/community/${data.slug}/assessments/${assessment.id}`;

    const open = await prisma.assessmentSubmission.findFirst({
      where: { assessmentId: assessment.id, memberId: member.id, status: "IN_PROGRESS" },
    });
    if (open) redirect(href);
    assertOpen(assessment);
    const used = await prisma.assessmentSubmission.count({ where: { assessmentId: assessment.id, memberId: member.id } });
    if (used >= assessment.maxAttempts) throw new UserError("Ya usaste todos tus intentos.");
    try {
      await prisma.assessmentSubmission.create({
        data: { assessmentId: assessment.id, memberId: member.id, attempt: used + 1 },
      });
    } catch {
      // Doble clic: el índice único ya registró este intento.
    }
    redirect(href);
  });
}

export async function submitAttempt(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), assessmentId: z.string(), submissionId: z.string() }).loose().parse(fields(formData));
    const { community, member, assessment } = await loadForStudent(data.slug, data.assessmentId);
    const submission = await prisma.assessmentSubmission.findFirst({
      where: { id: data.submissionId, assessmentId: assessment.id, memberId: member.id },
    });
    if (!submission || submission.status !== "IN_PROGRESS") throw new UserError("Este intento ya se entregó.");

    const now = new Date();
    const limit = deadlineFor(submission.startedAt, assessment.timeLimitMinutes);
    const late =
      (limit !== null && now.getTime() > limit.getTime() + DEADLINE_GRACE_MS) ||
      (assessment.dueAt !== null && now.getTime() > assessment.dueAt.getTime() + DEADLINE_GRACE_MS);

    const questions = assessment.questions as unknown as Question[];
    const answers = answersFromForm(questions, formData);
    const { scores, pendingManual } = scoreAnswers(questions, answers);
    const maxPoints = totalPoints(questions);
    const scale = await effectiveScale(community, assessment.course.gradingScaleId);
    const result = pendingManual ? null : gradeFields(scale, sumScores(scores), maxPoints, community.locale);

    await prisma.$transaction(async (tx) => {
      // La condición sobre el estado evita que dos envíos simultáneos califiquen dos veces.
      const { count } = await tx.assessmentSubmission.updateMany({
        where: { id: submission.id, status: "IN_PROGRESS" },
        data: {
          answers,
          scores,
          late,
          submittedAt: now,
          status: result ? "GRADED" : "SUBMITTED",
          ...(result ? { ...result, gradedAt: now } : { maxPoints }),
        },
      });
      if (count === 0) throw new UserError("Este intento ya se entregó.");
      if (result?.passed) {
        await awardXp(tx, {
          communityId: community.id,
          slug: community.slug,
          memberId: member.id,
          action: "QUIZ_PASSED",
          sourceKey: `assessment:${assessment.id}`,
          timezone: community.timezone,
        });
      }
    });
    revalidatePath(`/community/${data.slug}`, "layout");
    redirect(`/community/${data.slug}/assessments/${assessment.id}?sent=${submission.id}`);
  });
}

export async function submitAssignment(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        assessmentId: z.string(),
        text: z.string().trim().max(20000, "La entrega admite hasta 20.000 caracteres."),
        linkUrl: optionalHttpsUrl,
      })
      .parse(fields(formData));
    if (!data.text && !data.linkUrl) throw new UserError("Escribe tu respuesta o comparte un enlace.");
    const { member, assessment } = await loadForStudent(data.slug, data.assessmentId);
    if (assessment.kind !== "ASSIGNMENT") throw new UserError("Esta evaluación no es una tarea.");
    assertOpen(assessment);

    const current = await prisma.assessmentSubmission.findFirst({
      where: { assessmentId: assessment.id, memberId: member.id },
      orderBy: { attempt: "desc" },
    });
    if (current?.status === "GRADED") throw new UserError("Tu entrega ya fue calificada.");
    const values = { text: data.text || null, linkUrl: data.linkUrl, status: "SUBMITTED" as const, submittedAt: new Date(), maxPoints: assessment.maxPoints };
    if (current) await prisma.assessmentSubmission.update({ where: { id: current.id }, data: values });
    else await prisma.assessmentSubmission.create({ data: { ...values, assessmentId: assessment.id, memberId: member.id, attempt: 1 } });
    revalidatePath(`/community/${data.slug}`, "layout");
    return current ? "Entrega actualizada. Puedes cambiarla hasta que la califiquen." : "Entrega enviada. Puedes cambiarla hasta que la califiquen.";
  });
}
