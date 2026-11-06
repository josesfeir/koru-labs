"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requireMember, requirePermission } from "@/src/lib/auth/guards";
import { can, isStaff } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { rateLimit } from "@/src/lib/rate-limit";
import { awardXp, revokeXp } from "@/src/lib/gamification/award";

const body = z.string().trim().min(1, "Escribe algo antes de publicar.").max(10000, "El texto es demasiado largo.");

const refresh = (slug: string) => revalidatePath(`/community/${slug}`, "layout");

export async function createPost(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        categoryId: z.string().min(1, "Elige una categoría."),
        title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(140),
        body,
      })
      .parse(fields(formData));
    const { community, member } = await requireMember(data.slug);
    await rateLimit(`post:${member.id}`, 10, 600);

    const category = await prisma.category.findFirst({
      where: { id: data.categoryId, communityId: community.id },
    });
    if (!category) throw new UserError("Esa categoría ya no existe.");
    if (category.staffOnly && !isStaff(member.role)) {
      throw new UserError("Solo el equipo puede publicar en esta categoría.");
    }

    await prisma.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          communityId: community.id,
          categoryId: category.id,
          authorId: member.id,
          title: data.title,
          body: data.body,
        },
      });
      await awardXp(tx, {
        communityId: community.id,
        slug: community.slug,
        memberId: member.id,
        action: "POST",
        sourceKey: `post:${post.id}`,
        timezone: community.timezone,
      });
    });
    refresh(data.slug);
    return "Publicado.";
  });
}

export async function createComment(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), postId: z.string(), parentId: z.string().optional(), body })
      .parse(fields(formData));
    const { community, member, user } = await requireMember(data.slug);
    await rateLimit(`comment:${member.id}`, 30, 600);

    const post = await prisma.post.findFirst({
      where: { id: data.postId, communityId: community.id, hiddenAt: null },
      include: { author: true },
    });
    if (!post) throw new UserError("Esta publicación ya no está disponible.");
    if (post.locked && !can(member.role, "moderation.manage")) {
      throw new UserError("Esta conversación está cerrada.");
    }
    if (data.parentId) {
      const parent = await prisma.comment.findFirst({ where: { id: data.parentId, postId: post.id } });
      if (!parent) throw new UserError("El comentario que respondes ya no existe.");
    }

    await prisma.$transaction(async (tx) => {
      const comment = await tx.comment.create({
        data: {
          communityId: community.id,
          postId: post.id,
          authorId: member.id,
          parentId: data.parentId || null,
          body: data.body,
        },
      });
      await tx.post.update({ where: { id: post.id }, data: { commentCount: { increment: 1 } } });
      await awardXp(tx, {
        communityId: community.id,
        slug: community.slug,
        memberId: member.id,
        action: "COMMENT",
        sourceKey: `comment:${comment.id}`,
        timezone: community.timezone,
      });
      if (post.authorId !== member.id) {
        await tx.notification.create({
          data: {
            userId: post.author.userId,
            communityId: community.id,
            type: "COMMENT",
            title: `${user.name} comentó “${post.title}”`,
            href: `/community/${community.slug}/post/${post.id}`,
          },
        });
      }
    });
    refresh(data.slug);
  });
}

export async function togglePostLike(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), postId: z.string() }).parse(fields(formData));
    const { community, member } = await requireMember(data.slug);
    const post = await prisma.post.findFirst({ where: { id: data.postId, communityId: community.id, hiddenAt: null } });
    if (!post) throw new UserError("Esta publicación ya no está disponible.");
    const sourceKey = `like:post:${post.id}:${member.id}`;

    await prisma.$transaction(async (tx) => {
      const removed = await tx.postLike.deleteMany({ where: { postId: post.id, memberId: member.id } });
      if (removed.count > 0) {
        await tx.post.update({ where: { id: post.id }, data: { likeCount: { decrement: 1 } } });
        await revokeXp(tx, post.authorId, sourceKey, community.slug);
        return;
      }
      await tx.postLike.create({ data: { postId: post.id, memberId: member.id } });
      await tx.post.update({ where: { id: post.id }, data: { likeCount: { increment: 1 } } });
      if (post.authorId !== member.id) {
        await awardXp(tx, {
          communityId: community.id,
          slug: community.slug,
          memberId: post.authorId,
          action: "LIKE_RECEIVED",
          sourceKey,
          timezone: community.timezone,
          countsForStreak: false,
        });
      }
    });
    refresh(data.slug);
  });
}

export async function toggleCommentLike(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), commentId: z.string() }).parse(fields(formData));
    const { community, member } = await requireMember(data.slug);
    const comment = await prisma.comment.findFirst({
      where: { id: data.commentId, communityId: community.id, hiddenAt: null },
    });
    if (!comment) throw new UserError("Este comentario ya no está disponible.");
    const sourceKey = `like:comment:${comment.id}:${member.id}`;

    await prisma.$transaction(async (tx) => {
      const removed = await tx.commentLike.deleteMany({ where: { commentId: comment.id, memberId: member.id } });
      if (removed.count > 0) {
        await tx.comment.update({ where: { id: comment.id }, data: { likeCount: { decrement: 1 } } });
        await revokeXp(tx, comment.authorId, sourceKey, community.slug);
        return;
      }
      await tx.commentLike.create({ data: { commentId: comment.id, memberId: member.id } });
      await tx.comment.update({ where: { id: comment.id }, data: { likeCount: { increment: 1 } } });
      if (comment.authorId !== member.id) {
        await awardXp(tx, {
          communityId: community.id,
          slug: community.slug,
          memberId: comment.authorId,
          action: "LIKE_RECEIVED",
          sourceKey,
          timezone: community.timezone,
          countsForStreak: false,
        });
      }
    });
    refresh(data.slug);
  });
}

/** Autor o moderación. Se oculta en vez de borrar para conservar el historial. */
export async function hidePost(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), postId: z.string() }).parse(fields(formData));
    const { community, member, user } = await requireMember(data.slug);
    const post = await prisma.post.findFirst({ where: { id: data.postId, communityId: community.id } });
    if (!post) throw new UserError("Esta publicación ya no está disponible.");
    const moderating = post.authorId !== member.id;
    if (moderating && !can(member.role, "moderation.manage")) {
      throw new UserError("No tienes permiso para hacer esto.");
    }
    await prisma.post.update({ where: { id: post.id }, data: { hiddenAt: new Date() } });
    if (moderating) {
      await prisma.auditLog.create({
        data: { communityId: community.id, actorId: user.id, action: "post.hidden", targetType: "Post", targetId: post.id },
      });
    }
    refresh(data.slug);
    redirect(`/community/${data.slug}`);
  });
}

export async function hideComment(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), commentId: z.string() }).parse(fields(formData));
    const { community, member, user } = await requireMember(data.slug);
    const comment = await prisma.comment.findFirst({
      where: { id: data.commentId, communityId: community.id, hiddenAt: null },
    });
    if (!comment) throw new UserError("Este comentario ya no está disponible.");
    const moderating = comment.authorId !== member.id;
    if (moderating && !can(member.role, "moderation.manage")) {
      throw new UserError("No tienes permiso para hacer esto.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.comment.update({ where: { id: comment.id }, data: { hiddenAt: new Date() } });
      await tx.post.update({ where: { id: comment.postId }, data: { commentCount: { decrement: 1 } } });
      if (moderating) {
        await tx.auditLog.create({
          data: { communityId: community.id, actorId: user.id, action: "comment.hidden", targetType: "Comment", targetId: comment.id },
        });
      }
    });
    refresh(data.slug);
  });
}

export async function togglePostFlag(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ slug: z.string(), postId: z.string(), flag: z.enum(["pinned", "locked"]) })
      .parse(fields(formData));
    const { community } = await requirePermission(data.slug, "moderation.manage");
    const post = await prisma.post.findFirst({ where: { id: data.postId, communityId: community.id } });
    if (!post) throw new UserError("Esta publicación ya no está disponible.");
    await prisma.post.update({ where: { id: post.id }, data: { [data.flag]: !post[data.flag] } });
    refresh(data.slug);
  });
}

export async function reportContent(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        postId: z.string().optional(),
        commentId: z.string().optional(),
        reason: z.string().trim().min(3, "Cuéntanos brevemente qué ocurre.").max(500),
      })
      .parse(fields(formData));
    const { community, member } = await requireMember(data.slug);
    await rateLimit(`report:${member.id}`, 10, 3600);

    if (data.postId) {
      const post = await prisma.post.findFirst({ where: { id: data.postId, communityId: community.id } });
      if (!post) throw new UserError("Esta publicación ya no está disponible.");
    }
    if (data.commentId) {
      const comment = await prisma.comment.findFirst({ where: { id: data.commentId, communityId: community.id } });
      if (!comment) throw new UserError("Este comentario ya no está disponible.");
    }
    await prisma.report.create({
      data: {
        communityId: community.id,
        reporterId: member.id,
        postId: data.postId || null,
        commentId: data.commentId || null,
        reason: data.reason,
      },
    });
    return "Gracias. El equipo de moderación lo revisará.";
  });
}
