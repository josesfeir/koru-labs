"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requirePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { paymentsEnabled } from "@/src/lib/organization";
import { slugify } from "@/src/lib/format";
import { checkbox, optionalHttpsUrl, positiveInt } from "@/src/lib/validation";

const refresh = (slug: string) => revalidatePath(`/community/${slug}`, "layout");

async function context(slug: string) {
  return requirePermission(slug, "content.manage_courses");
}

async function ownedCourse(communityId: string, courseId: string) {
  const course = await prisma.course.findFirst({ where: { id: courseId, communityId } });
  if (!course) throw new UserError("Ese curso ya no existe.");
  return course;
}

async function ownedLesson(communityId: string, lessonId: string) {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, course: { communityId } },
    include: { course: true },
  });
  if (!lesson) throw new UserError("Esa lección ya no existe.");
  return lesson;
}

async function uniqueSlug(base: string, exists: (slug: string) => Promise<unknown>) {
  const clean = base || "contenido";
  let slug = clean;
  for (let i = 2; await exists(slug); i += 1) slug = `${clean}-${i}`;
  return slug;
}

export async function createCourse(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(120) })
      .parse(fields(formData));
    const { community } = await context(data.slug);
    const slug = await uniqueSlug(slugify(data.title), (value) =>
      prisma.course.findFirst({ where: { communityId: community.id, slug: value } }),
    );
    const position = await prisma.course.count({ where: { communityId: community.id } });
    const course = await prisma.course.create({
      data: {
        communityId: community.id,
        title: data.title,
        slug,
        position,
        modules: { create: { title: "Módulo 1", position: 0 } },
      },
    });
    refresh(data.slug);
    redirect(`/community/${data.slug}/admin/content/${course.id}`);
  });
}

export async function updateCourse(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        courseId: z.string(),
        title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(120),
        summary: z.string().trim().max(600),
        coverUrl: optionalHttpsUrl,
        status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
        access: z.enum(["OPEN", "LEVEL", "PLAN"]),
        requiredLevel: positiveInt("El nivel debe ser un número entero.", 100),
        planId: z.string(),
      })
      .parse(fields(formData));
    const { community, member } = await context(data.slug);
    await ownedCourse(community.id, data.courseId);
    if (data.status === "PUBLISHED" && !["OWNER", "ADMIN", "COMMUNITY_MANAGER", "INSTRUCTOR"].includes(member.role)) {
      throw new UserError("No tienes permiso para publicar cursos.");
    }
    if (data.access === "PLAN" && !paymentsEnabled(community.organizationType)) {
      throw new UserError("Las instituciones no venden cursos por plan.");
    }
    if (data.access === "PLAN") {
      const plan = await prisma.plan.findFirst({ where: { id: data.planId, communityId: community.id } });
      if (!plan) throw new UserError("Elige el plan que da acceso a este curso.");
    }
    await prisma.course.update({
      where: { id: data.courseId },
      data: {
        title: data.title,
        summary: data.summary || null,
        coverUrl: data.coverUrl,
        status: data.status,
        access: data.access,
        requiredLevel: data.access === "LEVEL" ? Math.max(1, data.requiredLevel) : null,
        planId: data.access === "PLAN" ? data.planId : null,
      },
    });
    refresh(data.slug);
    return "Curso guardado.";
  });
}

export async function createModule(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), courseId: z.string(), title: z.string().trim().min(2, "Escribe un título.").max(120) })
      .parse(fields(formData));
    const { community } = await context(data.slug);
    await ownedCourse(community.id, data.courseId);
    const position = await prisma.courseModule.count({ where: { courseId: data.courseId } });
    await prisma.courseModule.create({ data: { courseId: data.courseId, title: data.title, position } });
    refresh(data.slug);
  });
}

async function ownedModule(communityId: string, moduleId: string) {
  const courseModule = await prisma.courseModule.findFirst({
    where: { id: moduleId, course: { communityId } },
  });
  if (!courseModule) throw new UserError("Ese módulo ya no existe.");
  return courseModule;
}

export async function deleteModule(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), moduleId: z.string() }).parse(fields(formData));
    const { community } = await context(data.slug);
    const courseModule = await ownedModule(community.id, data.moduleId);
    const remaining = await prisma.courseModule.count({ where: { courseId: courseModule.courseId } });
    if (remaining <= 1) throw new UserError("Un curso necesita al menos un módulo.");
    await prisma.courseModule.delete({ where: { id: courseModule.id } });
    refresh(data.slug);
  });
}

export async function createLesson(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), moduleId: z.string(), title: z.string().trim().min(2, "Escribe un título.").max(120) })
      .parse(fields(formData));
    const { community } = await context(data.slug);
    const courseModule = await ownedModule(community.id, data.moduleId);
    const slug = await uniqueSlug(slugify(data.title), (value) =>
      prisma.lesson.findFirst({ where: { courseId: courseModule.courseId, slug: value } }),
    );
    const position = await prisma.lesson.count({ where: { moduleId: courseModule.id } });
    const lesson = await prisma.lesson.create({
      data: { courseId: courseModule.courseId, moduleId: courseModule.id, title: data.title, slug, position },
    });
    refresh(data.slug);
    redirect(`/community/${data.slug}/admin/content/${courseModule.courseId}/lessons/${lesson.id}`);
  });
}

export async function updateLesson(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        lessonId: z.string(),
        title: z.string().trim().min(2, "Escribe un título.").max(120),
        body: z.string().max(50000, "La lección es demasiado larga."),
        videoUrl: optionalHttpsUrl,
        durationMinutes: z.string().transform((value) => (value ? Number(value) : null)),
        published: checkbox,
      })
      .parse(fields(formData));
    const { community } = await context(data.slug);
    await ownedLesson(community.id, data.lessonId);
    await prisma.lesson.update({
      where: { id: data.lessonId },
      data: {
        title: data.title,
        body: data.body,
        videoUrl: data.videoUrl,
        durationMinutes: Number.isInteger(data.durationMinutes) ? data.durationMinutes : null,
        published: data.published,
      },
    });
    refresh(data.slug);
    return "Lección guardada.";
  });
}

export async function deleteLesson(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), lessonId: z.string() }).parse(fields(formData));
    const { community } = await context(data.slug);
    const lesson = await ownedLesson(community.id, data.lessonId);
    await prisma.lesson.delete({ where: { id: lesson.id } });
    refresh(data.slug);
    redirect(`/community/${data.slug}/admin/content/${lesson.courseId}`);
  });
}

export async function moveLesson(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), lessonId: z.string(), direction: z.enum(["up", "down"]) })
      .parse(fields(formData));
    const { community } = await context(data.slug);
    const lesson = await ownedLesson(community.id, data.lessonId);
    const siblings = await prisma.lesson.findMany({
      where: { moduleId: lesson.moduleId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    const index = siblings.findIndex((item) => item.id === lesson.id);
    const swapWith = siblings[index + (data.direction === "up" ? -1 : 1)];
    if (!swapWith) return;
    const reordered = [...siblings];
    reordered[index] = swapWith;
    reordered[siblings.indexOf(swapWith)] = lesson;
    await prisma.$transaction(
      reordered.map((item, position) => prisma.lesson.update({ where: { id: item.id }, data: { position } })),
    );
    refresh(data.slug);
  });
}

export async function saveQuizSettings(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        lessonId: z.string(),
        passPercent: positiveInt("Usa un porcentaje entre 0 y 100.", 100),
      })
      .parse(fields(formData));
    const { community } = await context(data.slug);
    await ownedLesson(community.id, data.lessonId);
    await prisma.quiz.upsert({
      where: { lessonId: data.lessonId },
      create: { lessonId: data.lessonId, passPercent: data.passPercent },
      update: { passPercent: data.passPercent },
    });
    refresh(data.slug);
    return "Puntaje guardado.";
  });
}

export async function addQuestion(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        lessonId: z.string(),
        prompt: z.string().trim().min(3, "Escribe la pregunta.").max(500),
        option0: z.string().trim().max(200),
        option1: z.string().trim().max(200),
        option2: z.string().trim().max(200),
        option3: z.string().trim().max(200),
        correct: z.coerce.number({ error: "Marca la respuesta correcta." }).int().min(0).max(3),
      })
      .parse(fields(formData));
    const { community } = await context(data.slug);
    await ownedLesson(community.id, data.lessonId);

    const raw = [data.option0, data.option1, data.option2, data.option3];
    if (!raw[data.correct]) throw new UserError("La respuesta correcta no puede quedar vacía.");
    const options = raw.filter(Boolean);
    if (options.length < 2) throw new UserError("Escribe al menos dos respuestas.");
    const correctIndex = options.indexOf(raw[data.correct]);

    const quiz = await prisma.quiz.upsert({
      where: { lessonId: data.lessonId },
      create: { lessonId: data.lessonId },
      update: {},
    });
    const position = await prisma.quizQuestion.count({ where: { quizId: quiz.id } });
    await prisma.quizQuestion.create({
      data: { quizId: quiz.id, prompt: data.prompt, options, correctIndex, position },
    });
    refresh(data.slug);
    return "Pregunta agregada.";
  });
}

export async function deleteQuestion(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), questionId: z.string() }).parse(fields(formData));
    const { community } = await context(data.slug);
    await prisma.quizQuestion.deleteMany({
      where: { id: data.questionId, quiz: { lesson: { course: { communityId: community.id } } } },
    });
    refresh(data.slug);
  });
}
