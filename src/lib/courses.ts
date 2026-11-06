import { courseAccess } from "./access";
import { getActivePlanIds } from "./community";
import { prisma } from "./db";
import { isStaff, type CommunityRole } from "./auth/permissions";

type Viewer = { id: string; role: CommunityRole; level: number; communityId: string };

/** Staff ve borradores para revisarlos; los miembros solo lo publicado. */
export async function getCourseForViewer(viewer: Viewer, courseSlug: string) {
  const staff = isStaff(viewer.role);
  const course = await prisma.course.findFirst({
    where: {
      communityId: viewer.communityId,
      slug: courseSlug,
      status: staff ? { not: "ARCHIVED" } : "PUBLISHED",
    },
    include: {
      plan: { select: { name: true } },
      modules: {
        orderBy: { position: "asc" },
        include: {
          lessons: {
            where: staff ? {} : { published: true },
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: { id: true, title: true, slug: true, durationMinutes: true, published: true },
          },
        },
      },
    },
  });
  if (!course) return null;
  const activePlanIds = await getActivePlanIds(viewer.id);
  const lessonIds = course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id));
  const progress = await prisma.lessonProgress.findMany({
    where: { memberId: viewer.id, lessonId: { in: lessonIds } },
    select: { lessonId: true },
  });
  return {
    course,
    access: courseAccess(course, { ...viewer, activePlanIds }),
    completed: new Set(progress.map((item) => item.lessonId)),
    lessons: course.modules.flatMap((module) => module.lessons),
  };
}
