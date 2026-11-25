import { Lock, MessageCircle, Pin } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { createPost, togglePostLike } from "@/src/actions/feed";
import { ActionForm } from "@/src/components/action-form";
import { ArokiWelcome } from "@/src/components/aroki-welcome";
import { LikeButton } from "@/src/components/like-button";
import { RailMasks } from "@/src/components/masks";
import { LevelCard, RailLeaderboard, RailNextEvent } from "@/src/components/member-rail";
import { Avatar, EmptyState, Field, LevelChip, Pager, SubmitButton } from "@/src/components/ui";
import { getCommunity, requireMember } from "@/src/lib/auth/guards";
import { isStaff } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { plainText, timeAgo } from "@/src/lib/format";
import { arokiWelcomeCookie, kairuEnabled } from "@/src/lib/kairu";

const PAGE_SIZE = 20;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ cat?: string; page?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const community = await getCommunity((await params).slug);
  return { title: community?.name ?? "Comunidad" };
}

export default async function FeedPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { cat, page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const { community, user, member } = await requireMember(slug);

  const categories = await prisma.category.findMany({
    where: { communityId: community.id },
    orderBy: { position: "asc" },
  });
  const active = categories.find((category) => category.slug === cat);
  const posts = await prisma.post.findMany({
    where: { communityId: community.id, hiddenAt: null, ...(active ? { categoryId: active.id } : {}) },
    include: {
      author: { include: { user: { select: { name: true, image: true } } } },
      category: { select: { name: true } },
      likes: { where: { memberId: member.id }, select: { memberId: true } },
    },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
  });
  const visible = posts.slice(0, PAGE_SIZE);
  const writable = categories.filter((category) => !category.staffOnly || isStaff(member.role));
  const showWelcome = kairuEnabled(community) && !(await cookies()).has(arokiWelcomeCookie(slug));

  return (
    <main className="page community-page with-rail">
      <div className="stack">
        {showWelcome && <ArokiWelcome slug={slug} />}
        <Link className="mobile-progress" href={`/community/${slug}/leaderboard`}>
          <LevelChip level={member.level} />
          <span>Tu progreso</span>
          <span>{member.xp} XP · {member.streakDays} {member.streakDays === 1 ? "día" : "días"} de racha</span>
        </Link>
        <details className="panel composer">
          <summary>
            <Avatar name={user.name} image={user.image} />
            <span>Comparte algo con la comunidad</span>
          </summary>
          <ActionForm action={createPost} fields={{ slug }} className="stack" resetOnSuccess quiet>
            <input name="title" placeholder="Título" aria-label="Título" required minLength={3} maxLength={140} />
            <textarea name="body" placeholder="¿Qué quieres contar o preguntar?" aria-label="Contenido" required />
            <div className="row row--between" style={{ flexWrap: "wrap" }}>
              <div style={{ minWidth: 200 }}>
                <Field label="Categoría">
                  <select name="categoryId" defaultValue={active && writable.includes(active) ? active.id : writable[0]?.id}>
                    {writable.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <SubmitButton>Publicar</SubmitButton>
            </div>
          </ActionForm>
        </details>

        <nav className="tabs" aria-label="Filtrar por categoría" style={{ marginBottom: 0 }}>
          <Link href={`/community/${slug}`} aria-current={!active ? "page" : undefined}>Todo</Link>
          {categories.map((category) => (
            <Link key={category.id} href={`/community/${slug}?cat=${category.slug}`} aria-current={active?.id === category.id ? "page" : undefined}>
              {category.name}
            </Link>
          ))}
        </nav>

        <div className="panel panel--flush">
          {visible.length === 0 ? (
            <EmptyState title="Aún no hay publicaciones aquí">Sé la primera persona en romper el hielo.</EmptyState>
          ) : (
            visible.map((post) => (
              <article className="post-card" key={post.id}>
                <div className="post-card__meta">
                  <Avatar name={post.author.user.name} image={post.author.user.image} />
                  <div className="post-card__who">
                    <strong>
                      <Link href={`/community/${slug}/members/${post.authorId}`} style={{ textDecoration: "none" }}>{post.author.user.name}</Link>
                      <LevelChip level={post.author.level} />
                    </strong>
                    <div>{timeAgo(post.createdAt)} · {post.category.name}</div>
                  </div>
                  <span className="row" style={{ marginLeft: "auto", color: "var(--secondary)" }}>
                    {post.pinned && <Pin size={16} aria-label="Fijada" />}
                    {post.locked && <Lock size={16} aria-label="Cerrada" />}
                  </span>
                </div>
                <h2><Link href={`/community/${slug}/post/${post.id}`}>{post.title}</Link></h2>
                <p className="post-card__excerpt">{plainText(post.body)}</p>
                <div className="post-card__actions">
                  <LikeButton
                    action={togglePostLike}
                    fields={{ slug, postId: post.id }}
                    liked={post.likes.length > 0}
                    count={post.likeCount}
                  />
                  <Link className="meta-button" href={`/community/${slug}/post/${post.id}`} aria-label={`${post.commentCount} comentarios`}>
                    <MessageCircle size={16} aria-hidden />
                    {post.commentCount}
                  </Link>
                </div>
              </article>
            ))
          )}
        </div>
        <Pager basePath={`/community/${slug}`} page={page} hasNext={posts.length > PAGE_SIZE} params={cat ? { cat } : undefined} />
      </div>

      <aside className="rail">
        <LevelCard slug={slug} />
        <RailMasks slug={slug} />
        <RailNextEvent slug={slug} />
        <RailLeaderboard slug={slug} />
      </aside>
    </main>
  );
}
