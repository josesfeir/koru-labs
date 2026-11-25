import type { Prisma, XpAction } from "@/src/generated/prisma/client";

import { dayKey, levelForXp, nextStreak } from "./levels";
import { unlockMasks } from "./masks";

type Tx = Prisma.TransactionClient;

const socialActions: XpAction[] = ["POST", "COMMENT", "LIKE_RECEIVED"];

const configField = {
  POST: "xpPost",
  COMMENT: "xpComment",
  LIKE_RECEIVED: "xpLikeReceived",
  LESSON_COMPLETED: "xpLesson",
  COURSE_COMPLETED: "xpCourse",
  QUIZ_PASSED: "xpQuiz",
  EVENT_RSVP: "xpEvent",
} as const;

async function applyLevel(
  tx: Tx,
  member: { id: string; userId: string; level: number; xp: number; communityId: string },
  slug: string,
) {
  const levels = await tx.level.findMany({ where: { communityId: member.communityId } });
  if (levels.length === 0) return;
  const reached = levelForXp(levels, member.xp);
  if (reached.level === member.level) return;
  await tx.communityMember.update({ where: { id: member.id }, data: { level: reached.level } });
  if (reached.level > member.level) {
    await tx.notification.create({
      data: {
        userId: member.userId,
        communityId: member.communityId,
        type: "LEVEL_UP",
        title: `Subiste al nivel ${reached.level}: ${reached.name}`,
        href: `/community/${slug}/leaderboard`,
      },
    });
  }
}

async function evaluateBadges(tx: Tx, memberId: string, communityId: string, slug: string) {
  const badges = await tx.badge.findMany({
    where: { communityId, active: true, rule: { not: "MANUAL" }, holders: { none: { memberId } } },
  });
  if (badges.length === 0) return;

  const member = await tx.communityMember.findUniqueOrThrow({ where: { id: memberId } });
  const rules = new Set(badges.map((badge) => badge.rule));
  // Secuencial: una transacción interactiva usa una sola conexión.
  const values: Record<string, number> = {
    STREAK_DAYS: member.longestStreak,
    LEVEL: member.level,
    POSTS: rules.has("POSTS") ? await tx.post.count({ where: { authorId: memberId, hiddenAt: null } }) : 0,
    COMMENTS: rules.has("COMMENTS")
      ? await tx.comment.count({ where: { authorId: memberId, hiddenAt: null } })
      : 0,
    LIKES_RECEIVED: rules.has("LIKES_RECEIVED")
      ? await tx.xpEvent.count({ where: { memberId, action: "LIKE_RECEIVED" } })
      : 0,
    LESSONS_COMPLETED: rules.has("LESSONS_COMPLETED")
      ? await tx.lessonProgress.count({ where: { memberId } })
      : 0,
    COURSES_COMPLETED: rules.has("COURSES_COMPLETED")
      ? await tx.enrollment.count({ where: { memberId, completedAt: { not: null } } })
      : 0,
  };

  for (const badge of badges) {
    if ((values[badge.rule] ?? 0) < badge.threshold) continue;
    await tx.memberBadge.createMany({ data: { memberId, badgeId: badge.id }, skipDuplicates: true });
    await tx.notification.create({
      data: {
        userId: member.userId,
        communityId,
        type: "BADGE",
        title: `Ganaste la insignia ${badge.name}`,
        href: `/community/${slug}/members/${memberId}`,
      },
    });
  }
}

/** Cuenta el día de hoy en la racha. Repetirlo el mismo día no cambia nada. */
async function touchStreak(
  tx: Tx,
  member: { id: string; lastActiveDay: string | null; streakDays: number; longestStreak: number },
  timezone: string,
) {
  const today = dayKey(new Date(), timezone);
  const streakDays = nextStreak(member.lastActiveDay, today, member.streakDays);
  await tx.communityMember.update({
    where: { id: member.id },
    data: { streakDays, lastActiveDay: today, longestStreak: Math.max(member.longestStreak, streakDays) },
  });
}

/** Entrar a la comunidad también cuenta para la racha, y puede desbloquear insignias y máscaras. */
export async function registerVisit(
  tx: Tx,
  input: { communityId: string; slug: string; memberId: string; timezone: string },
) {
  const member = await tx.communityMember.findUniqueOrThrow({ where: { id: input.memberId } });
  await touchStreak(tx, member, input.timezone);
  const config = await tx.gamificationConfig.findUnique({ where: { communityId: input.communityId } });
  if (!config?.enabled) return;
  await evaluateBadges(tx, input.memberId, input.communityId, input.slug);
  await unlockMasks(tx, input.memberId, input.communityId);
}

/** Suma XP una sola vez por `sourceKey`, y actualiza racha, nivel e insignias. */
export async function awardXp(
  tx: Tx,
  input: {
    communityId: string;
    slug: string;
    memberId: string;
    action: Exclude<XpAction, "MANUAL">;
    sourceKey: string;
    timezone: string;
    /** Recibir un me gusta no es actividad propia: no mueve la racha. */
    countsForStreak?: boolean;
  },
) {
  const config = await tx.gamificationConfig.findUnique({ where: { communityId: input.communityId } });
  const member = await tx.communityMember.findUniqueOrThrow({ where: { id: input.memberId } });

  if (input.countsForStreak !== false) await touchStreak(tx, member, input.timezone);

  if (!config?.enabled) return 0;

  let points: number = config[configField[input.action]];
  if (socialActions.includes(input.action)) {
    const since = new Date(Date.now() - 86_400_000);
    const earned = await tx.xpEvent.aggregate({
      where: { memberId: member.id, action: { in: socialActions }, createdAt: { gte: since } },
      _sum: { points: true },
    });
    points = Math.min(points, config.socialDailyCap - (earned._sum.points ?? 0));
  }

  if (points > 0) {
    const created = await tx.xpEvent.createMany({
      data: {
        communityId: input.communityId,
        memberId: member.id,
        action: input.action,
        points,
        sourceKey: input.sourceKey,
      },
      skipDuplicates: true,
    });
    if (created.count === 0) return 0;
    const updated = await tx.communityMember.update({
      where: { id: member.id },
      data: { xp: { increment: points } },
    });
    await applyLevel(tx, updated, input.slug);
  } else {
    points = 0;
  }

  await evaluateBadges(tx, member.id, input.communityId, input.slug);
  await unlockMasks(tx, member.id, input.communityId);
  return points;
}

/** Revierte un premio (por ejemplo, al quitar un me gusta). */
export async function revokeXp(tx: Tx, memberId: string, sourceKey: string, slug: string) {
  const event = await tx.xpEvent.findUnique({ where: { memberId_sourceKey: { memberId, sourceKey } } });
  if (!event) return;
  await tx.xpEvent.delete({ where: { id: event.id } });
  const member = await tx.communityMember.update({
    where: { id: memberId },
    data: { xp: { decrement: event.points } },
  });
  const xp = Math.max(0, member.xp);
  if (xp !== member.xp) await tx.communityMember.update({ where: { id: memberId }, data: { xp } });
  await applyLevel(tx, { ...member, xp }, slug);
}

/** Ajuste manual del equipo: siempre deja rastro como evento propio. */
export async function adjustXp(
  tx: Tx,
  input: { communityId: string; slug: string; memberId: string; points: number; note: string },
) {
  await tx.xpEvent.create({
    data: {
      communityId: input.communityId,
      memberId: input.memberId,
      action: "MANUAL",
      points: input.points,
      note: input.note,
      sourceKey: `manual:${crypto.randomUUID()}`,
    },
  });
  const member = await tx.communityMember.update({
    where: { id: input.memberId },
    data: { xp: { increment: input.points } },
  });
  const xp = Math.max(0, member.xp);
  if (xp !== member.xp) await tx.communityMember.update({ where: { id: member.id }, data: { xp } });
  await applyLevel(tx, { ...member, xp }, input.slug);
  await unlockMasks(tx, member.id, input.communityId);
}
