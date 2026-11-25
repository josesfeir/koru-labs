"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requirePermission } from "@/src/lib/auth/guards";
import { audit } from "@/src/lib/community";
import { zonedToUtc } from "@/src/lib/dates";
import { prisma } from "@/src/lib/db";
import { awardXp } from "@/src/lib/gamification/award";
import { needsManualGrading, questionTypes, sumScores, totalPoints, type Scores } from "@/src/lib/grading/assessment";
import { effectiveScale, gradeFields } from "@/src/lib/grading/data";
import { presetKeys, scalePresets, scaleProblem, type LetterBand, type Scale } from "@/src/lib/grading/scale";
import { checkbox } from "@/src/lib/validation";

const refresh = (slug: string) => revalidatePath(`/community/${slug}`, "layout");
const id = z.string().min(1);

async function ownedAssessment(communityId: string, assessmentId: string) {
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, communityId },
    include: { course: true },
  });
  if (!assessment) throw new UserError("Esa evaluación ya no existe.");
  return assessment;
}

/** Cambiar preguntas con intentos rendidos dejaría notas que ya no corresponden. */
async function assertNoAttempts(assessmentId: string) {
  const attempts = await prisma.assessmentSubmission.count({ where: { assessmentId } });
  if (attempts > 0) {
    throw new UserError("Ya hay intentos rendidos. Para cambiar las preguntas, duplica la evaluación.");
  }
}

// ---------- Escalas ----------

function scaleFromForm(formData: FormData, kind: "NUMERIC" | "LETTER"): Omit<Scale, "name"> {
  const num = (name: string, fallback = 0) => {
    const value = Number(String(formData.get(name) ?? "").replace(",", "."));
    return Number.isFinite(value) ? value : fallback;
  };
  if (kind === "LETTER") {
    const labels = formData.getAll("bandLabel").map((value) => String(value).trim().slice(0, 40));
    const mins = formData.getAll("bandMin").map((value) => Number(value));
    const passing = new Set(formData.getAll("bandPassing").map(String));
    const bands: LetterBand[] = labels
      .map((label, index) => ({ label, minPercent: mins[index], passing: passing.has(String(index)) }))
      .filter((band) => band.label && Number.isFinite(band.minPercent))
      .map((band) => ({ ...band, minPercent: Math.min(100, Math.max(0, band.minPercent)) }));
    return { kind, minGrade: 0, maxGrade: 100, passGrade: 60, passPercent: 60, decimals: 0, bands };
  }
  return {
    kind,
    minGrade: num("minGrade"),
    maxGrade: num("maxGrade"),
    passGrade: num("passGrade"),
    passPercent: num("passPercent"),
    decimals: Math.round(num("decimals", 1)),
    bands: [],
  };
}

export async function createScale(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), preset: z.enum(presetKeys) }).parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "grades.manage");
    const preset: Scale = scalePresets[data.preset];
    const count = await prisma.gradingScale.count({ where: { communityId: community.id } });
    if (count >= 20) throw new UserError("Puedes tener hasta 20 escalas.");
    await prisma.$transaction(async (tx) => {
      const scale = await tx.gradingScale.create({
        data: { ...preset, bands: preset.bands, communityId: community.id, isDefault: count === 0 },
      });
      await audit(tx, { communityId: community.id, actorId: user.id, action: "grading.scale_created", targetType: "GradingScale", targetId: scale.id });
    });
    refresh(data.slug);
    return "Escala creada. Ajústala a tu reglamento.";
  });
}

export async function updateScale(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), scaleId: id, name: z.string().trim().min(2, "Ponle un nombre a la escala.").max(60) })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "grades.manage");
    const existing = await prisma.gradingScale.findFirst({ where: { id: data.scaleId, communityId: community.id } });
    if (!existing) throw new UserError("Esa escala ya no existe.");
    const values = scaleFromForm(formData, existing.kind);
    const problem = scaleProblem({ name: data.name, ...values });
    if (problem) throw new UserError(problem);
    await prisma.$transaction(async (tx) => {
      await tx.gradingScale.update({ where: { id: existing.id }, data: { name: data.name, ...values, bands: values.bands } });
      await audit(tx, { communityId: community.id, actorId: user.id, action: "grading.scale_updated", targetType: "GradingScale", targetId: existing.id });
    });
    refresh(data.slug);
    return "Escala guardada. Las notas de sus cursos ya se recalcularon.";
  });
}

export async function setDefaultScale(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), scaleId: id }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    const scale = await prisma.gradingScale.findFirst({ where: { id: data.scaleId, communityId: community.id } });
    if (!scale) throw new UserError("Esa escala ya no existe.");
    await prisma.$transaction([
      prisma.gradingScale.updateMany({ where: { communityId: community.id, isDefault: true }, data: { isDefault: false } }),
      prisma.gradingScale.update({ where: { id: scale.id }, data: { isDefault: true } }),
    ]);
    refresh(data.slug);
  });
}

export async function deleteScale(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), scaleId: id }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    const scale = await prisma.gradingScale.findFirst({ where: { id: data.scaleId, communityId: community.id } });
    if (!scale) return;
    if (scale.isDefault) throw new UserError("Elige otra escala predeterminada antes de eliminar esta.");
    await prisma.gradingScale.delete({ where: { id: scale.id } });
    refresh(data.slug);
  });
}

export async function setCourseScale(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), courseId: id, scaleId: z.string() }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    if (data.scaleId) {
      const scale = await prisma.gradingScale.findFirst({ where: { id: data.scaleId, communityId: community.id } });
      if (!scale) throw new UserError("Esa escala ya no existe.");
    }
    const { count } = await prisma.course.updateMany({
      where: { id: data.courseId, communityId: community.id },
      data: { gradingScaleId: data.scaleId || null },
    });
    if (count === 0) throw new UserError("Ese curso ya no existe.");
    refresh(data.slug);
    return "Escala del curso actualizada.";
  });
}

// ---------- Evaluaciones ----------

export async function createAssessment(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        courseId: id,
        title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(120),
        kind: z.enum(["QUIZ", "ASSIGNMENT"]),
      })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "grades.manage");
    const course = await prisma.course.findFirst({ where: { id: data.courseId, communityId: community.id } });
    if (!course) throw new UserError("Ese curso ya no existe.");
    const position = await prisma.assessment.count({ where: { courseId: course.id } });
    const assessment = await prisma.$transaction(async (tx) => {
      const created = await tx.assessment.create({
        data: { communityId: community.id, courseId: course.id, title: data.title, kind: data.kind, position, maxPoints: data.kind === "QUIZ" ? 0 : 100 },
      });
      await audit(tx, { communityId: community.id, actorId: user.id, action: "assessment.created", targetType: "Assessment", targetId: created.id });
      return created;
    });
    redirect(`/community/${data.slug}/admin/grading/${course.id}/${assessment.id}`);
  });
}

const optionalInt = (max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value)))
    .refine((value) => value === null || (Number.isInteger(value) && value >= 1 && value <= max), message);

export async function updateAssessment(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        assessmentId: id,
        title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(120),
        instructions: z.string().trim().max(10000),
        weight: z.coerce.number({ error: "La ponderación va de 0 a 100." }).min(0, "La ponderación va de 0 a 100.").max(100, "La ponderación va de 0 a 100."),
        maxPoints: z.coerce.number().min(1, "El puntaje total debe ser al menos 1.").max(10000).optional(),
        opensAt: z.string().trim(),
        dueAt: z.string().trim(),
        timeLimitMinutes: optionalInt(600, "El tiempo límite va de 1 a 600 minutos."),
        maxAttempts: z.coerce.number().int().min(1, "Permite al menos un intento.").max(20, "Hasta 20 intentos."),
        shuffleQuestions: checkbox,
        showAnswers: checkbox,
      })
      .parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    const assessment = await ownedAssessment(community.id, data.assessmentId);
    const opensAt = data.opensAt ? zonedToUtc(data.opensAt, community.timezone) : null;
    const dueAt = data.dueAt ? zonedToUtc(data.dueAt, community.timezone) : null;
    if (opensAt && dueAt && dueAt <= opensAt) throw new UserError("El cierre debe ser posterior a la apertura.");
    await prisma.assessment.update({
      where: { id: assessment.id },
      data: {
        title: data.title,
        instructions: data.instructions,
        weight: data.weight,
        ...(assessment.kind === "ASSIGNMENT" && data.maxPoints ? { maxPoints: data.maxPoints } : {}),
        opensAt,
        dueAt,
        timeLimitMinutes: assessment.kind === "QUIZ" ? data.timeLimitMinutes : null,
        maxAttempts: assessment.kind === "QUIZ" ? data.maxAttempts : 1,
        shuffleQuestions: data.shuffleQuestions,
        showAnswers: data.showAnswers,
      },
    });
    refresh(data.slug);
    return "Evaluación guardada.";
  });
}

export async function setAssessmentStatus(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), assessmentId: id, status: z.enum(["DRAFT", "PUBLISHED", "CLOSED"]) })
      .parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "grades.manage");
    const assessment = await ownedAssessment(community.id, data.assessmentId);
    let maxPoints = assessment.maxPoints;
    if (data.status === "PUBLISHED" && assessment.kind === "QUIZ") {
      const questions = await prisma.assessmentQuestion.findMany({ where: { assessmentId: assessment.id } });
      if (questions.length === 0) throw new UserError("Agrega al menos una pregunta antes de publicar.");
      maxPoints = totalPoints(questions);
    }
    if (data.status === "DRAFT") {
      const attempts = await prisma.assessmentSubmission.count({ where: { assessmentId: assessment.id } });
      if (attempts > 0) throw new UserError("Ya hay intentos rendidos: puedes cerrarla, pero no volver a borrador.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.assessment.update({ where: { id: assessment.id }, data: { status: data.status, maxPoints } });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: `assessment.${data.status.toLowerCase()}`,
        targetType: "Assessment",
        targetId: assessment.id,
      });
    });
    refresh(data.slug);
    return data.status === "PUBLISHED" ? "Evaluación publicada. Tus estudiantes ya la ven." : data.status === "CLOSED" ? "Evaluación cerrada." : "Volvió a borrador.";
  });
}

export async function deleteAssessment(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), assessmentId: id }).parse(fields(formData));
    const { community, user } = await requirePermission(data.slug, "grades.manage");
    const assessment = await ownedAssessment(community.id, data.assessmentId);
    await prisma.$transaction(async (tx) => {
      await tx.assessment.delete({ where: { id: assessment.id } });
      await audit(tx, {
        communityId: community.id,
        actorId: user.id,
        action: "assessment.deleted",
        targetType: "Assessment",
        targetId: assessment.id,
        metadata: { title: assessment.title },
      });
    });
    redirect(`/community/${data.slug}/admin/grading/${assessment.courseId}`);
  });
}

export async function duplicateAssessment(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), assessmentId: id }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    const source = await ownedAssessment(community.id, data.assessmentId);
    const questions = await prisma.assessmentQuestion.findMany({ where: { assessmentId: source.id }, orderBy: { position: "asc" } });
    const position = await prisma.assessment.count({ where: { courseId: source.courseId } });
    const copy = await prisma.assessment.create({
      data: {
        communityId: community.id,
        courseId: source.courseId,
        title: `${source.title} (copia)`.slice(0, 120),
        instructions: source.instructions,
        kind: source.kind,
        weight: source.weight,
        maxPoints: source.maxPoints,
        timeLimitMinutes: source.timeLimitMinutes,
        maxAttempts: source.maxAttempts,
        shuffleQuestions: source.shuffleQuestions,
        showAnswers: source.showAnswers,
        position,
        questions: {
          create: questions.map((question) => ({
            type: question.type,
            prompt: question.prompt,
            options: question.options ?? [],
            correct: question.correct ?? [],
            points: question.points,
            explanation: question.explanation,
            position: question.position,
          })),
        },
      },
    });
    redirect(`/community/${data.slug}/admin/grading/${source.courseId}/${copy.id}`);
  });
}

export async function moveAssessment(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), assessmentId: id, direction: z.enum(["up", "down"]) }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    const assessment = await ownedAssessment(community.id, data.assessmentId);
    const siblings = await prisma.assessment.findMany({
      where: { courseId: assessment.courseId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    const index = siblings.findIndex((item) => item.id === assessment.id);
    const target = index + (data.direction === "up" ? -1 : 1);
    if (target < 0 || target >= siblings.length) return;
    const reordered = [...siblings];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    await prisma.$transaction(
      reordered.map((item, position) => prisma.assessment.update({ where: { id: item.id }, data: { position } })),
    );
    refresh(data.slug);
  });
}

// ---------- Preguntas ----------

export async function addAssessmentQuestion(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        assessmentId: id,
        type: z.enum(questionTypes),
        prompt: z.string().trim().min(3, "Escribe el enunciado.").max(4000),
        points: z.coerce.number({ error: "Indica el puntaje." }).positive("El puntaje debe ser mayor a 0.").max(1000),
        explanation: z.string().trim().max(2000).default(""),
        accepted: z.string().default(""),
      })
      .parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    const assessment = await ownedAssessment(community.id, data.assessmentId);
    if (assessment.kind !== "QUIZ") throw new UserError("Las tareas no llevan preguntas.");
    await assertNoAttempts(assessment.id);

    let options: string[] = [];
    let correct: (number | string)[] = [];
    if (data.type === "SINGLE_CHOICE" || data.type === "MULTIPLE_CHOICE") {
      const raw = formData.getAll("option").map((value) => String(value).trim().slice(0, 500));
      const marked = new Set(formData.getAll("correct").map(Number));
      const kept = raw.map((text, index) => ({ text, marked: marked.has(index) })).filter((option) => option.text);
      if (kept.length < 2) throw new UserError("Escribe al menos dos alternativas.");
      if (kept.length > 10) throw new UserError("Usa hasta 10 alternativas.");
      options = kept.map((option) => option.text);
      correct = kept.flatMap((option, index) => (option.marked ? [index] : []));
      if (correct.length === 0) throw new UserError("Marca la alternativa correcta.");
      if (data.type === "SINGLE_CHOICE" && correct.length > 1) throw new UserError("Marca solo una alternativa correcta.");
    } else if (data.type === "TRUE_FALSE") {
      const answer = formData.get("truth");
      if (answer !== "0" && answer !== "1") throw new UserError("Indica si la afirmación es verdadera o falsa.");
      correct = [Number(answer)];
    } else if (data.type === "SHORT_ANSWER") {
      correct = data.accepted.split("\n").map((line) => line.trim().slice(0, 200)).filter(Boolean).slice(0, 20);
      if (correct.length === 0) throw new UserError("Escribe al menos una respuesta aceptada.");
    }

    const position = await prisma.assessmentQuestion.count({ where: { assessmentId: assessment.id } });
    await prisma.assessmentQuestion.create({
      data: {
        assessmentId: assessment.id,
        type: data.type,
        prompt: data.prompt,
        options,
        correct,
        points: data.points,
        explanation: data.explanation || null,
        position,
      },
    });
    if (assessment.status !== "DRAFT") {
      const questions = await prisma.assessmentQuestion.findMany({ where: { assessmentId: assessment.id } });
      await prisma.assessment.update({ where: { id: assessment.id }, data: { maxPoints: totalPoints(questions) } });
    }
    refresh(data.slug);
    return "Pregunta agregada.";
  });
}

export async function deleteAssessmentQuestion(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), questionId: id }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    const question = await prisma.assessmentQuestion.findFirst({
      where: { id: data.questionId, assessment: { communityId: community.id } },
    });
    if (!question) return;
    await assertNoAttempts(question.assessmentId);
    await prisma.$transaction(async (tx) => {
      await tx.assessmentQuestion.delete({ where: { id: question.id } });
      const rest = await tx.assessmentQuestion.findMany({ where: { assessmentId: question.assessmentId }, orderBy: { position: "asc" } });
      for (const [position, item] of rest.entries()) {
        if (item.position !== position) await tx.assessmentQuestion.update({ where: { id: item.id }, data: { position } });
      }
    });
    refresh(data.slug);
  });
}

export async function moveAssessmentQuestion(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), questionId: id, direction: z.enum(["up", "down"]) }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "grades.manage");
    const question = await prisma.assessmentQuestion.findFirst({
      where: { id: data.questionId, assessment: { communityId: community.id } },
    });
    if (!question) return;
    const siblings = await prisma.assessmentQuestion.findMany({ where: { assessmentId: question.assessmentId }, orderBy: { position: "asc" } });
    const index = siblings.findIndex((item) => item.id === question.id);
    const target = index + (data.direction === "up" ? -1 : 1);
    if (target < 0 || target >= siblings.length) return;
    const reordered = [...siblings];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    await prisma.$transaction(
      reordered.map((item, position) => prisma.assessmentQuestion.update({ where: { id: item.id }, data: { position } })),
    );
    refresh(data.slug);
  });
}

// ---------- Corrección ----------

export async function gradeSubmission(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        submissionId: id,
        feedback: z.string().trim().max(5000).default(""),
      })
      .parse(fields(formData));
    const { community, member: grader } = await requirePermission(data.slug, "grades.grade");
    const submission = await prisma.assessmentSubmission.findFirst({
      where: { id: data.submissionId, assessment: { communityId: community.id } },
      include: {
        assessment: { include: { course: true, questions: true } },
        member: { select: { id: true, userId: true } },
      },
    });
    if (!submission) throw new UserError("Esa entrega ya no existe.");
    if (submission.status === "IN_PROGRESS") throw new UserError("El estudiante aún no entrega este intento.");
    const { assessment } = submission;

    const readPoints = (name: string, max: number) => {
      const raw = String(formData.get(name) ?? "").trim().replace(",", ".");
      if (raw === "") return null;
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0 || value > max) {
        throw new UserError(`Los puntajes van de 0 a ${max}.`);
      }
      return Math.round(value * 100) / 100;
    };

    let points: number;
    let maxPoints: number;
    const scores: Scores = {};
    if (assessment.kind === "ASSIGNMENT") {
      const value = readPoints("points", assessment.maxPoints);
      if (value === null) throw new UserError("Escribe el puntaje obtenido.");
      points = value;
      maxPoints = assessment.maxPoints;
    } else {
      const previous = (submission.scores ?? {}) as Scores;
      for (const question of assessment.questions) {
        const value = readPoints(`score-${question.id}`, question.points);
        if (value !== null) scores[question.id] = value;
        else if (question.id in previous) scores[question.id] = previous[question.id];
        else if (needsManualGrading(question)) throw new UserError("Asigna puntaje a todas las preguntas de desarrollo.");
        else scores[question.id] = 0;
      }
      points = sumScores(scores);
      maxPoints = totalPoints(assessment.questions);
    }

    const scale = await effectiveScale(community, assessment.course.gradingScaleId);
    const result = gradeFields(scale, points, maxPoints, community.locale);
    await prisma.$transaction(async (tx) => {
      await tx.assessmentSubmission.update({
        where: { id: submission.id },
        data: {
          ...result,
          ...(assessment.kind === "QUIZ" ? { scores } : {}),
          status: "GRADED",
          feedback: data.feedback || null,
          gradedAt: new Date(),
          gradedById: grader.id,
        },
      });
      await tx.notification.create({
        data: {
          userId: submission.member.userId,
          communityId: community.id,
          type: "GRADE",
          // Sin la nota en el texto: si cambia la escala, la notificación no queda desactualizada.
          title: `Ya tienes nota en ${assessment.title}`,
          href: `/community/${data.slug}/assessments/${assessment.id}`,
        },
      });
      if (result.passed) {
        await awardXp(tx, {
          communityId: community.id,
          slug: community.slug,
          memberId: submission.member.id,
          action: "QUIZ_PASSED",
          sourceKey: `assessment:${assessment.id}`,
          timezone: community.timezone,
          // Califica el docente: no es actividad del estudiante.
          countsForStreak: false,
        });
      }
    });
    refresh(data.slug);
    return `Calificado: ${result.gradeLabel}. Le avisamos al estudiante.`;
  });
}
