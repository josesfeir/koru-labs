import { prisma } from "../db";
import { finalGrade, gradeFromPercent, presetForCountry, toScale, type Scale } from "./scale";

type CommunityRef = { id: string; countryCode: string };

/** Escala del curso, si no la de la comunidad, y si tampoco existe, la del país. */
export async function effectiveScale(community: CommunityRef, gradingScaleId?: string | null): Promise<Scale & { id: string | null }> {
  const row =
    (gradingScaleId
      ? await prisma.gradingScale.findFirst({ where: { id: gradingScaleId, communityId: community.id } })
      : null) ?? (await prisma.gradingScale.findFirst({ where: { communityId: community.id, isDefault: true } }));
  return row ? { ...toScale(row), id: row.id } : { ...presetForCountry(community.countryCode), id: null };
}

export function percentOf(points: number, maxPoints: number) {
  return maxPoints > 0 ? Math.min(100, Math.max(0, (points / maxPoints) * 100)) : 0;
}

/** Cierra un intento: puntaje → porcentaje → nota según la escala. */
export function gradeFields(scale: Scale, points: number, maxPoints: number, locale?: string) {
  const percent = percentOf(points, maxPoints);
  const result = gradeFromPercent(scale, percent, locale);
  return { points, maxPoints, percent, grade: result.grade, gradeLabel: result.label, passed: result.passed };
}

type GradedRow = { assessmentId: string; memberId: string; percent: number | null; grade: number | null; gradeLabel: string | null; passed: boolean | null };

/** Mejor intento calificado por evaluación y estudiante. */
export function bestAttempts<T extends GradedRow>(rows: T[]) {
  const best = new Map<string, T>();
  for (const row of rows) {
    const key = `${row.assessmentId}:${row.memberId}`;
    const current = best.get(key);
    if (!current || (row.percent ?? 0) > (current.percent ?? 0)) best.set(key, row);
  }
  return best;
}

export async function courseGradebook(community: CommunityRef & { locale: string }, courseId: string, limit = 1000) {
  const course = await prisma.course.findFirst({ where: { id: courseId, communityId: community.id } });
  if (!course) return null;
  const scale = await effectiveScale(community, course.gradingScaleId);
  const assessments = await prisma.assessment.findMany({
    where: { courseId: course.id, status: { not: "DRAFT" } },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  const students = await prisma.communityMember.findMany({
    where: { communityId: community.id, role: "MEMBER", status: "ACTIVE" },
    include: { user: { select: { name: true, email: true, image: true } } },
    orderBy: { user: { name: "asc" } },
    take: limit + 1,
  });
  const rows = await prisma.assessmentSubmission.findMany({
    where: { assessmentId: { in: assessments.map((item) => item.id) }, status: "GRADED" },
    select: { assessmentId: true, memberId: true, percent: true, grade: true, gradeLabel: true, passed: true },
  });
  const best = bestAttempts(rows);
  const weightOf = new Map(assessments.map((item) => [item.id, item.weight]));

  const table = students.slice(0, limit).map((student) => {
    // La nota se deriva siempre del porcentaje con la escala vigente: si el docente
    // ajusta la exigencia, todo el curso se recalcula sin tocar las entregas.
    const cells = assessments.map((assessment) => {
      const row = best.get(`${assessment.id}:${student.id}`);
      return row ? { ...row, result: gradeFromPercent(scale, row.percent ?? 0, community.locale) } : null;
    });
    const graded = cells.filter((cell): cell is NonNullable<typeof cell> => cell !== null);
    const final = finalGrade(
      scale,
      graded.map((cell) => ({ weight: weightOf.get(cell.assessmentId) ?? 0, percent: cell.percent ?? 0, grade: cell.result.grade })),
      community.locale,
    );
    return { student, cells, final, complete: graded.length === assessments.length };
  });
  const weightTotal = assessments.reduce((sum, item) => sum + item.weight, 0);
  return { course, scale, assessments, table, weightTotal, truncated: students.length > limit };
}

/** Notas de un estudiante en un curso, o en todos los cursos publicados si no se indica. */
export async function studentGrades(community: CommunityRef & { locale: string }, memberId: string, courseId?: string) {
  const courses = await prisma.course.findMany({
    where: {
      communityId: community.id,
      status: "PUBLISHED",
      ...(courseId ? { id: courseId } : {}),
      assessments: { some: { status: { not: "DRAFT" } } },
    },
    include: { assessments: { where: { status: { not: "DRAFT" } }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  const ids = courses.flatMap((course) => course.assessments.map((item) => item.id));
  const submissions = await prisma.assessmentSubmission.findMany({
    where: { memberId, assessmentId: { in: ids }, status: { not: "IN_PROGRESS" } },
    select: { assessmentId: true, memberId: true, percent: true, grade: true, gradeLabel: true, passed: true, status: true },
  });
  const best = bestAttempts(submissions.filter((row) => row.status === "GRADED"));
  const waiting = new Set(submissions.filter((row) => row.status === "SUBMITTED").map((row) => row.assessmentId));

  return Promise.all(
    courses.map(async (course) => {
      const scale = await effectiveScale(community, course.gradingScaleId);
      const items = course.assessments.map((assessment) => {
        const row = best.get(`${assessment.id}:${memberId}`);
        return {
          assessment,
          result: row ? gradeFromPercent(scale, row.percent ?? 0, community.locale) : null,
          percent: row?.percent ?? null,
          pending: !row && waiting.has(assessment.id),
        };
      });
      const graded = items.filter((item) => item.result);
      const final = finalGrade(
        scale,
        graded.map((item) => ({ weight: item.assessment.weight, percent: item.percent ?? 0, grade: item.result!.grade })),
        community.locale,
      );
      return { course, scale, items, final, complete: graded.length === items.length };
    }),
  );
}
