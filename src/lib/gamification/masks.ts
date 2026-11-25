import type { Prisma } from "@/src/generated/prisma/client";

import { kairuEnabled } from "../kairu";
import { maskStates, newlyEarned, type MaskValues } from "../kairu-masks";

type Db = Prisma.TransactionClient;

/** Avance real de la persona en cada logro. Secuencial: dentro de una transacción hay una sola conexión. */
async function maskValues(db: Db, memberId: string): Promise<MaskValues> {
  const member = await db.communityMember.findUniqueOrThrow({
    where: { id: memberId },
    select: { level: true, longestStreak: true },
  });
  const posts = await db.post.count({ where: { authorId: memberId, hiddenAt: null } });
  const comments = await db.comment.count({ where: { authorId: memberId, hiddenAt: null } });
  const lessons = await db.lessonProgress.count({ where: { memberId } });
  const courses = await db.enrollment.count({ where: { memberId, completedAt: { not: null } } });
  // Un me gusta propio no cuenta.
  const postLikes = await db.postLike.count({ where: { post: { authorId: memberId }, memberId: { not: memberId } } });
  const commentLikes = await db.commentLike.count({
    where: { comment: { authorId: memberId }, memberId: { not: memberId } },
  });
  // Cada evaluación cuenta una vez, aunque se apruebe en varios intentos.
  const passed = await db.assessmentSubmission.findMany({
    where: { memberId, status: "GRADED", passed: true },
    distinct: ["assessmentId"],
    select: { assessmentId: true },
  });
  return {
    streakDays: member.longestStreak,
    level: member.level,
    posts,
    comments,
    lessons,
    courses,
    likes: postLikes + commentLikes,
    assessments: passed.length,
  };
}

async function earnedKeys(db: Db, memberId: string) {
  const rows = await db.memberMask.findMany({ where: { memberId }, select: { mask: true } });
  return new Set(rows.map((row) => row.mask));
}

/** Registra las máscaras recién ganadas. No hace nada en marca blanca ni con la gamificación apagada. */
export async function unlockMasks(tx: Db, memberId: string, communityId: string) {
  const community = await tx.community.findUniqueOrThrow({
    where: { id: communityId },
    select: { whiteLabel: { select: { status: true } }, gamification: { select: { enabled: true } } },
  });
  if (!kairuEnabled(community) || !community.gamification?.enabled) return;
  const earned = newlyEarned(await maskValues(tx, memberId), await earnedKeys(tx, memberId));
  if (earned.length === 0) return;
  await tx.memberMask.createMany({ data: earned.map((mask) => ({ memberId, mask: mask.key })), skipDuplicates: true });
}

export async function memberMasks(db: Db, memberId: string) {
  return maskStates(await maskValues(db, memberId), await earnedKeys(db, memberId));
}
