import { apiRoute, paginated, parsePagination } from "@/src/lib/api/http";
import { prisma } from "@/src/lib/db";

export const GET = apiRoute("READ", async ({ community, url }) => {
  const pagination = parsePagination(url);
  const courses = await prisma.course.findMany({
    where: { communityId: community.id, status: "PUBLISHED" },
    include: { _count: { select: { lessons: { where: { published: true } }, enrollments: true } } },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    skip: pagination.skip,
    take: pagination.limit + 1,
  });
  const page = paginated(courses, pagination);
  return {
    ...page,
    data: page.data.map((course) => ({
      id: course.id,
      title: course.title,
      slug: course.slug,
      summary: course.summary,
      access: course.access,
      lessonCount: course._count.lessons,
      enrollmentCount: course._count.enrollments,
    })),
  };
});
