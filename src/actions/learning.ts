"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { progressPercent, courseAccess } from "@/src/lib/access";
import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requireMember } from "@/src/lib/auth/guards";
import { getActivePlanIds } from "@/src/lib/community";
import { prisma } from "@/src/lib/db";
import { awardXp } from "@/src/lib/gamification/award";

async function loadLesson(slug: string, lessonId: string) {
  const context = await requireMember(slug);
  const lesson = await prisma.lesson.findFirst({
    where: {
      id: lessonId,
      published: true,
      course: { communityId: context.community.id, status: "PUBLISHED" },
    },
    include: { course: true, quiz: { include: { questions: { orderBy: { position: "asc" } } } } },
  });
  if (!lesson) throw new UserError("Esta lección ya no está disponible.");
  const activePlanIds = await getActivePlanIds(context.member.id);
  const access = courseAccess(lesson.course, { ...context.member, activePlanIds });
  if (!access.allowed) throw new UserError("Aún no tienes acceso a este curso.");
  return { ...context, lesson };
}

export async function completeLesson(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), lessonId: z.string() }).parse(fields(formData));
    const { community, member, lesson } = await loadLesson(data.slug, data.lessonId);

    if (lesson.quiz && lesson.quiz.questions.length > 0) {
      const passed = await prisma.quizAttempt.findFirst({
        where: { quizId: lesson.quiz.id, memberId: member.id, passed: true },
      });
      if (!passed) throw new UserError("Aprueba el cuestionario para completar esta lección.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.lessonProgress.createMany({
        data: { lessonId: lesson.id, memberId: member.id },
        skipDuplicates: true,
      });
      await awardXp(tx, {
        communityId: community.id,
        slug: community.slug,
        memberId: member.id,
        action: "LESSON_COMPLETED",
        sourceKey: `lesson:${lesson.id}`,
        timezone: community.timezone,
      });

      const total = await tx.lesson.count({ where: { courseId: lesson.courseId, published: true } });
      const done = await tx.lessonProgress.count({
        where: { memberId: member.id, lesson: { courseId: lesson.courseId, published: true } },
      });
      const percent = progressPercent(done, total);
      const finished = total > 0 && done >= total;
      const enrollment = await tx.enrollment.upsert({
        where: { courseId_memberId: { courseId: lesson.courseId, memberId: member.id } },
        create: {
          communityId: community.id,
          courseId: lesson.courseId,
          memberId: member.id,
          progressPercent: percent,
        },
        update: { progressPercent: percent },
      });
      if (finished && !enrollment.completedAt) {
        await tx.enrollment.update({
          where: { id: enrollment.id },
          data: { completedAt: new Date(), certificateCode: randomBytes(9).toString("base64url") },
        });
        await awardXp(tx, {
          communityId: community.id,
          slug: community.slug,
          memberId: member.id,
          action: "COURSE_COMPLETED",
          sourceKey: `course:${lesson.courseId}`,
          timezone: community.timezone,
        });
      }
    });
    revalidatePath(`/community/${data.slug}`, "layout");
  });
}

export async function submitQuiz(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), lessonId: z.string() }).loose().parse(fields(formData));
    const { community, member, lesson } = await loadLesson(data.slug, data.lessonId);
    const quiz = lesson.quiz;
    if (!quiz || quiz.questions.length === 0) throw new UserError("Esta lección no tiene cuestionario.");

    let correct = 0;
    for (const question of quiz.questions) {
      const answer = formData.get(`q-${question.id}`);
      if (answer === null) throw new UserError("Responde todas las preguntas antes de enviar.");
      if (Number(answer) === question.correctIndex) correct += 1;
    }
    const scorePercent = Math.round((correct / quiz.questions.length) * 100);
    const passed = scorePercent >= quiz.passPercent;

    await prisma.$transaction(async (tx) => {
      await tx.quizAttempt.create({ data: { quizId: quiz.id, memberId: member.id, scorePercent, passed } });
      if (passed) {
        await awardXp(tx, {
          communityId: community.id,
          slug: community.slug,
          memberId: member.id,
          action: "QUIZ_PASSED",
          sourceKey: `quiz:${quiz.id}`,
          timezone: community.timezone,
        });
      }
    });
    revalidatePath(`/community/${data.slug}`, "layout");
    if (!passed) {
      throw new UserError(`Obtuviste ${scorePercent}%. Necesitas ${quiz.passPercent}% para aprobar; puedes volver a intentarlo.`);
    }
    return `Aprobado con ${scorePercent}%.`;
  });
}
