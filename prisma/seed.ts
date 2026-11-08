/**
 * Datos de demostración para desarrollo. No se ejecuta durante el despliegue.
 * Cuentas: plataforma@, dueno@, ayudante@ y miembro@koruhub.test (contraseña: koru-demo-1234).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { provisionCommunity } from "../src/lib/community-setup";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 1 }),
});

async function main() {
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("El seed de demostración no corre en producción.");
  }
  if (await prisma.community.findUnique({ where: { slug: "circulo-de-diseno" } })) {
    console.log("La demo ya existe.");
    return;
  }

  const passwordHash = await hashPassword("koru-demo-1234");
  const person = (email: string, name: string, bio?: string) =>
    prisma.user.create({ data: { email, name, bio, passwordHash } });
  const owner = await person("dueno@koruhub.test", "Antonia Morales", "Diseñadora y fundadora del Círculo.");
  const camila = await person("camila@koruhub.test", "Camila Torres", "Enseño sistemas de diseño.");
  const tomas = await person("tomas@koruhub.test", "Tomás Rivera");
  const matias = await person("miembro@koruhub.test", "Matías Contreras", "Aprendiendo diseño de producto.");
  const sofia = await person("ayudante@koruhub.test", "Sofía Pérez", "Ayudante del curso de sistemas de diseño.");
  await prisma.user.create({
    data: { email: "plataforma@koruhub.test", name: "Dueño de plataforma", passwordHash, platformRole: "PLATFORM_OWNER" },
  });

  const community = await prisma.community.create({
    data: {
      name: "Círculo de Diseño",
      slug: "circulo-de-diseno",
      tagline: "Comunidad demo para aprender diseño de producto con otras personas.",
      description: "Esta es una **comunidad de demostración**. Sus personas, cursos y publicaciones son ficticios.",
      rules: "1. Trata bien a las demás personas.\n2. Comparte con generosidad.\n3. Da crédito a tus fuentes.",
    },
  });
  await prisma.$transaction((tx) => provisionCommunity(tx, community.id));

  const member = (userId: string, role: "OWNER" | "INSTRUCTOR" | "TEACHING_ASSISTANT" | "MODERATOR" | "MEMBER", xp: number, level: number) =>
    prisma.communityMember.create({ data: { communityId: community.id, userId, role, xp, level } });
  const ownerMember = await member(owner.id, "OWNER", 640, 6);
  const camilaMember = await member(camila.id, "INSTRUCTOR", 340, 5);
  await member(tomas.id, "MODERATOR", 95, 3);
  await member(sofia.id, "TEACHING_ASSISTANT", 60, 2);
  const matiasMember = await member(matias.id, "MEMBER", 45, 2);

  const category = await prisma.category.findFirstOrThrow({ where: { communityId: community.id, slug: "general" } });
  const announcements = await prisma.category.findFirstOrThrow({ where: { communityId: community.id, slug: "anuncios" } });

  await prisma.post.create({
    data: {
      communityId: community.id,
      categoryId: announcements.id,
      authorId: ownerMember.id,
      title: "Bienvenida al Círculo",
      body: "Preséntate en un comentario: **qué haces** y qué quieres aprender este mes.",
      pinned: true,
    },
  });
  await prisma.post.create({
    data: {
      communityId: community.id,
      categoryId: category.id,
      authorId: camilaMember.id,
      title: "¿Cómo documentan sus decisiones de diseño?",
      body: "Estoy armando una plantilla para registrar decisiones. ¿Qué campos les han servido?",
    },
  });

  const course = await prisma.course.create({
    data: {
      communityId: community.id,
      title: "Sistemas de diseño para equipos",
      slug: "sistemas-de-diseno",
      summary: "De los tokens a la adopción: cómo crear un sistema que el equipo realmente use.",
      status: "PUBLISHED",
      modules: { create: { title: "Fundamentos", position: 0 } },
    },
    include: { modules: true },
  });
  const moduleId = course.modules[0].id;
  await prisma.lesson.create({
    data: {
      courseId: course.id,
      moduleId,
      title: "Qué es un sistema de diseño",
      slug: "que-es",
      position: 0,
      published: true,
      durationMinutes: 8,
      body: "Un sistema de diseño es un **lenguaje compartido**.\n\n- Tokens\n- Componentes\n- Criterios de uso",
    },
  });
  const lessonTwo = await prisma.lesson.create({
    data: {
      courseId: course.id,
      moduleId,
      title: "Tokens de color",
      slug: "tokens-de-color",
      position: 1,
      published: true,
      durationMinutes: 12,
      body: "Nombra los colores por su **función**, no por su apariencia.",
    },
  });
  await prisma.quiz.create({
    data: {
      lessonId: lessonTwo.id,
      questions: {
        create: {
          prompt: "¿Cómo conviene nombrar un token de color?",
          options: ["Por su función", "Por su tono exacto", "Por quien lo creó"],
          correctIndex: 0,
          position: 0,
        },
      },
    },
  });

  await prisma.assessment.create({
    data: {
      communityId: community.id,
      courseId: course.id,
      title: "Prueba 1: fundamentos",
      instructions: "Tienes **20 minutos** y dos intentos. Cuenta el mejor.",
      kind: "QUIZ",
      status: "PUBLISHED",
      weight: 40,
      maxPoints: 7,
      timeLimitMinutes: 20,
      maxAttempts: 2,
      showAnswers: true,
      position: 0,
      questions: {
        create: [
          { type: "SINGLE_CHOICE", prompt: "¿Cómo conviene nombrar un token de color?", options: ["Por su función", "Por su tono exacto", "Por quien lo creó"], correct: [0], points: 2, position: 0, explanation: "El nombre funcional sobrevive a un cambio de marca." },
          { type: "MULTIPLE_CHOICE", prompt: "¿Qué forma parte de un sistema de diseño?", options: ["Tokens", "Componentes", "El logo del cliente", "Criterios de uso"], correct: [0, 1, 3], points: 3, position: 1 },
          { type: "TRUE_FALSE", prompt: "Un sistema de diseño es solo una librería de componentes.", correct: [1], points: 1, position: 2 },
          { type: "SHORT_ANSWER", prompt: "¿Cómo se llama la unidad mínima de decisión visual, como un color o un espaciado?", correct: ["token", "tokens", "design token"], points: 1, position: 3 },
        ],
      },
    },
  });
  await prisma.assessment.create({
    data: {
      communityId: community.id,
      courseId: course.id,
      title: "Tarea: audita un producto",
      instructions: "Elige una app que uses a diario y documenta tres inconsistencias visuales. Comparte un enlace a tu documento.",
      kind: "ASSIGNMENT",
      status: "PUBLISHED",
      weight: 60,
      maxPoints: 100,
      dueAt: new Date(Date.now() + 10 * 86_400_000),
      position: 1,
    },
  });

  await prisma.course.create({
    data: {
      communityId: community.id,
      title: "Portafolio que explica decisiones",
      slug: "portafolio",
      summary: "Un curso avanzado que se desbloquea con la participación.",
      status: "PUBLISHED",
      access: "LEVEL",
      requiredLevel: 3,
      position: 1,
      modules: { create: { title: "Módulo 1", position: 0 } },
    },
  });

  await prisma.plan.create({
    data: {
      communityId: community.id,
      name: "Círculo Pro",
      description: "Acceso a cursos avanzados y sesiones en vivo.",
      amount: 15000,
      currency: "CLP",
      interval: "MONTHLY",
    },
  });
  await prisma.event.create({
    data: {
      communityId: community.id,
      title: "Sesión en vivo: sistemas que sobreviven al crecimiento",
      description: "Trae tus preguntas.",
      location: "Enlace por confirmar",
      startsAt: new Date(Date.now() + 6 * 86_400_000),
    },
  });

  // Historial coherente con el XP sembrado, para que el ranking mensual tenga datos.
  await prisma.xpEvent.createMany({
    data: [
      { communityId: community.id, memberId: ownerMember.id, action: "MANUAL", points: 640, sourceKey: "seed:owner", note: "Datos de demostración" },
      { communityId: community.id, memberId: camilaMember.id, action: "MANUAL", points: 340, sourceKey: "seed:camila", note: "Datos de demostración" },
      { communityId: community.id, memberId: matiasMember.id, action: "MANUAL", points: 45, sourceKey: "seed:matias", note: "Datos de demostración" },
    ],
  });
  console.log("Demo creada: /community/circulo-de-diseno");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
