import { ApiError, apiRoute } from "@/src/lib/api/http";
import { prisma } from "@/src/lib/db";

export const GET = apiRoute<{ id: string }>("READ", async ({ community, params }) => {
  const course = await prisma.course.findFirst({
    where: { id: params.id, communityId: community.id, status: "PUBLISHED" },
    include: {
      modules: {
        orderBy: { position: "asc" },
        include: {
          lessons: {
            where: { published: true },
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: { id: true, title: true, durationMinutes: true },
          },
        },
      },
    },
  });
  if (!course) throw new ApiError(404, "not_found", "Ese curso no existe en esta comunidad.");
  return {
    data: {
      id: course.id,
      title: course.title,
      slug: course.slug,
      summary: course.summary,
      access: course.access,
      modules: course.modules.map((module) => ({
        id: module.id,
        title: module.title,
        lessons: module.lessons,
      })),
    },
  };
});
