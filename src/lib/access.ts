import { isStaff, type CommunityRole } from "./auth/permissions";

type CourseGate = {
  access: "OPEN" | "LEVEL" | "PLAN";
  requiredLevel: number | null;
  planId: string | null;
};

type Viewer = { role: CommunityRole; level: number; activePlanIds: readonly string[] };

export type CourseAccessResult =
  | { allowed: true }
  | { allowed: false; reason: "level"; requiredLevel: number }
  | { allowed: false; reason: "plan"; planId: string | null };

/** Rol, nivel y plan son cosas distintas: esta función es el único lugar donde se combinan. */
export function courseAccess(course: CourseGate, viewer: Viewer): CourseAccessResult {
  if (isStaff(viewer.role) || course.access === "OPEN") return { allowed: true };
  if (course.access === "LEVEL") {
    const requiredLevel = course.requiredLevel ?? 1;
    return viewer.level >= requiredLevel
      ? { allowed: true }
      : { allowed: false, reason: "level", requiredLevel };
  }
  return course.planId && viewer.activePlanIds.includes(course.planId)
    ? { allowed: true }
    : { allowed: false, reason: "plan", planId: course.planId };
}

export function isSubscriptionActive(
  subscription: { status: string; currentPeriodEnd: Date | null },
  now = new Date(),
) {
  if (subscription.status !== "ACTIVE") return false;
  return !subscription.currentPeriodEnd || subscription.currentPeriodEnd > now;
}

export function progressPercent(completed: number, total: number) {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((completed / total) * 100));
}
