import { prisma } from "../db";
import { DEADLINE_GRACE_MS, deadlineFor, scoreAnswers, sumScores, totalPoints, type Question } from "./assessment";
import { effectiveScale, gradeFields } from "./data";

/**
 * Un intento cuyo tiempo se agotó sin entrega se cierra con lo que haya: nada.
 * Lo llama la página al abrirse, así el intento no queda abierto para siempre.
 */
export async function expireStaleAttempt(submissionId: string, communityId: string, locale: string) {
  const submission = await prisma.assessmentSubmission.findFirst({
    where: { id: submissionId, status: "IN_PROGRESS", assessment: { communityId } },
    include: { assessment: { include: { course: true, questions: true, community: true } } },
  });
  if (!submission) return false;
  const { assessment } = submission;
  const limit = deadlineFor(submission.startedAt, assessment.timeLimitMinutes);
  const now = Date.now();
  const expired =
    (limit !== null && now > limit.getTime() + DEADLINE_GRACE_MS) ||
    (assessment.dueAt !== null && now > assessment.dueAt.getTime() + DEADLINE_GRACE_MS) ||
    assessment.status === "CLOSED";
  if (!expired) return false;
  const questions = assessment.questions as unknown as Question[];
  const { scores, pendingManual } = scoreAnswers(questions, {});
  const scale = await effectiveScale(assessment.community, assessment.course.gradingScaleId);
  const maxPoints = totalPoints(questions);
  const result = pendingManual ? null : gradeFields(scale, sumScores(scores), maxPoints, locale);
  await prisma.assessmentSubmission.updateMany({
    where: { id: submission.id, status: "IN_PROGRESS" },
    data: {
      scores,
      late: true,
      submittedAt: new Date(),
      status: result ? "GRADED" : "SUBMITTED",
      ...(result ? { ...result, gradedAt: new Date() } : { maxPoints }),
    },
  });
  return true;
}
