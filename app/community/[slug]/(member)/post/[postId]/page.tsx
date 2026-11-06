import { ArrowLeft, Flag, Lock, Pin, Reply, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  createComment,
  hideComment,
  hidePost,
  reportContent,
  toggleCommentLike,
  togglePostFlag,
  togglePostLike,
} from "@/src/actions/feed";
import { ActionForm } from "@/src/components/action-form";
import { LikeButton } from "@/src/components/like-button";
import { Markdown } from "@/src/components/markdown";
import { Avatar, LevelChip, SubmitButton } from "@/src/components/ui";
import { requireMember } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { timeAgo } from "@/src/lib/format";

export const metadata: Metadata = { title: "Publicación" };

function ReportForm({ slug, target }: { slug: string; target: Record<string, string> }) {
  return (
    <details className="inline-disclosure">
      <summary className="meta-button"><Flag size={15} aria-hidden /> Reportar</summary>
      <ActionForm action={reportContent} fields={{ slug, ...target }} className="stack stack--tight" resetOnSuccess>
        <input name="reason" placeholder="¿Qué ocurre?" aria-label="Motivo del reporte" required minLength={3} maxLength={500} />
        <div><SubmitButton variant="quiet" small>Enviar reporte</SubmitButton></div>
      </ActionForm>
    </details>
  );
}

export default async function PostPage({ params }: { params: Promise<{ slug: string; postId: string }> }) {
  const { slug, postId } = await params;
  const { community, member, user } = await requireMember(slug);
  const post = await prisma.post.findFirst({
    where: { id: postId, communityId: community.id, hiddenAt: null },
    include: {
      author: { include: { user: { select: { name: true, image: true } } } },
      category: true,
      likes: { where: { memberId: member.id } },
    },
  });
  if (!post) notFound();

  const comments = await prisma.comment.findMany({
    where: { postId: post.id, hiddenAt: null },
    include: {
      author: { include: { user: { select: { name: true, image: true } } } },
      likes: { where: { memberId: member.id } },
    },
    orderBy: { createdAt: "asc" },
  });
  const moderator = can(member.role, "moderation.manage");
  const roots = comments.filter((comment) => !comment.parentId);
  const canComment = !post.locked || moderator;

  function CommentItem({ comment }: { comment: (typeof comments)[number] }) {
    const replies = comments.filter((item) => item.parentId === comment.id);
    return (
      <div className="comment">
        <Avatar name={comment.author.user.name} image={comment.author.user.image} size="small" />
        <div className="comment__body">
          <div className="row small">
            <strong style={{ color: "var(--ink)" }}>{comment.author.user.name}</strong>
            <LevelChip level={comment.author.level} />
            <span className="muted">{timeAgo(comment.createdAt)}</span>
          </div>
          <Markdown>{comment.body}</Markdown>
          <div className="row" style={{ gap: 12 }}>
            <LikeButton
              action={toggleCommentLike}
              fields={{ slug, commentId: comment.id }}
              liked={comment.likes.length > 0}
              count={comment.likeCount}
            />
            {canComment && !comment.parentId && (
              <details className="inline-disclosure">
                <summary className="meta-button"><Reply size={15} aria-hidden /> Responder</summary>
                <ActionForm action={createComment} fields={{ slug, postId: post!.id, parentId: comment.id }} className="stack stack--tight" resetOnSuccess quiet>
                  <textarea name="body" aria-label="Tu respuesta" required style={{ minHeight: 70 }} />
                  <div><SubmitButton small>Responder</SubmitButton></div>
                </ActionForm>
              </details>
            )}
            {comment.authorId !== member.id && <ReportForm slug={slug} target={{ commentId: comment.id }} />}
            {(moderator || comment.authorId === member.id) && (
              <ActionForm action={hideComment} fields={{ slug, commentId: comment.id }} confirm="¿Eliminar este comentario?" quiet>
                <button className="meta-button" type="submit"><Trash2 size={15} aria-hidden /> Eliminar</button>
              </ActionForm>
            )}
          </div>
          {replies.length > 0 && (
            <div className="comment__replies">
              {replies.map((reply) => <CommentItem comment={reply} key={reply.id} />)}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <main className="page page--narrow community-page stack">
      <Link className="meta-button" href={`/community/${slug}`} style={{ alignSelf: "flex-start" }}>
        <ArrowLeft size={16} aria-hidden /> Volver al muro
      </Link>

      <article className="panel">
        <div className="post-card__meta">
          <Avatar name={post.author.user.name} image={post.author.user.image} />
          <div className="post-card__who">
            <strong>
              <Link href={`/community/${slug}/members/${post.authorId}`} style={{ textDecoration: "none" }}>{post.author.user.name}</Link>
              <LevelChip level={post.author.level} />
            </strong>
            <div>{timeAgo(post.createdAt)} · {post.category.name}</div>
          </div>
        </div>
        <h1 style={{ margin: "14px 0 10px", fontSize: "1.5rem" }}>{post.title}</h1>
        <Markdown>{post.body}</Markdown>
        <div className="row" style={{ gap: 12, marginTop: 14 }}>
          <LikeButton
            action={togglePostLike}
            fields={{ slug, postId: post.id }}
            liked={post.likes.length > 0}
            count={post.likeCount}
          />
          {post.authorId !== member.id && <ReportForm slug={slug} target={{ postId: post.id }} />}
          {moderator && (
            <>
              <ActionForm action={togglePostFlag} fields={{ slug, postId: post.id, flag: "pinned" }} quiet>
                <button className="meta-button" type="submit"><Pin size={15} aria-hidden /> {post.pinned ? "Desfijar" : "Fijar"}</button>
              </ActionForm>
              <ActionForm action={togglePostFlag} fields={{ slug, postId: post.id, flag: "locked" }} quiet>
                <button className="meta-button" type="submit"><Lock size={15} aria-hidden /> {post.locked ? "Reabrir" : "Cerrar"}</button>
              </ActionForm>
            </>
          )}
          {(moderator || post.authorId === member.id) && (
            <ActionForm action={hidePost} fields={{ slug, postId: post.id }} confirm="¿Eliminar esta publicación?" quiet>
              <button className="meta-button" type="submit"><Trash2 size={15} aria-hidden /> Eliminar</button>
            </ActionForm>
          )}
        </div>
      </article>

      <section className="panel stack" aria-label="Comentarios">
        <h2>{post.commentCount} {post.commentCount === 1 ? "comentario" : "comentarios"}</h2>
        {roots.map((comment) => <CommentItem comment={comment} key={comment.id} />)}
        {canComment ? (
          <ActionForm action={createComment} fields={{ slug, postId: post.id }} className="comment" resetOnSuccess quiet>
            <Avatar name={user.name} image={user.image} size="small" />
            <div className="comment__body stack stack--tight">
              <textarea name="body" placeholder="Escribe un comentario" aria-label="Tu comentario" required style={{ minHeight: 70 }} />
              <div><SubmitButton small>Comentar</SubmitButton></div>
            </div>
          </ActionForm>
        ) : (
          <p className="notice notice--info">Esta conversación está cerrada.</p>
        )}
      </section>
    </main>
  );
}
