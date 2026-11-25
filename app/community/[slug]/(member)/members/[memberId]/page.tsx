import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { KoruProgress } from "@/src/components/brand";
import { KairuLevel } from "@/src/components/kairu";
import { MaskSection } from "@/src/components/masks";
import { Avatar, BadgeIcon, EmptyState } from "@/src/components/ui";
import { requireMember } from "@/src/lib/auth/guards";
import { roleLabels } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { formatDate, formatNumber, timeAgo } from "@/src/lib/format";
import { levelProgress } from "@/src/lib/gamification/levels";
import { kairuEnabled } from "@/src/lib/kairu";

export const metadata: Metadata = { title: "Perfil" };

export default async function MemberProfilePage({ params }: { params: Promise<{ slug: string; memberId: string }> }) {
  const { slug, memberId } = await params;
  const { community } = await requireMember(slug);
  const profile = await prisma.communityMember.findFirst({
    where: { id: memberId, communityId: community.id, status: "ACTIVE" },
    include: {
      user: { select: { name: true, image: true, bio: true } },
      badges: { include: { badge: true }, orderBy: { awardedAt: "desc" } },
      posts: { where: { hiddenAt: null }, orderBy: { createdAt: "desc" }, take: 5 },
      _count: { select: { posts: { where: { hiddenAt: null } }, comments: { where: { hiddenAt: null } }, lessonProgress: true } },
    },
  });
  if (!profile) notFound();
  const levels = await prisma.level.findMany({ where: { communityId: community.id } });
  const progress = levelProgress(levels, profile.xp);

  return (
    <main className="page page--narrow community-page stack">
      <section className="panel">
        <div className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
          <Avatar name={profile.user.name} image={profile.user.image} size="large" />
          <div style={{ minWidth: 0 }}>
            <h1>{profile.user.name}</h1>
            <p className="small muted">
              {profile.role !== "MEMBER" && `${roleLabels[profile.role]} · `}Desde {formatDate(profile.joinedAt, community.timezone)}
            </p>
          </div>
        </div>
        {profile.user.bio && <p style={{ marginTop: 14 }}>{profile.user.bio}</p>}
        {kairuEnabled(community) ? (
          <div style={{ marginTop: 18 }}>
            <KairuLevel
              level={progress.current.level}
              name={progress.current.name}
              percent={progress.percent}
              size={72}
              detail={`${formatNumber(profile.xp)} XP · Racha más larga: ${profile.longestStreak} días`}
            />
          </div>
        ) : (
          <div className="level-card" style={{ marginTop: 18 }}>
            <KoruProgress percent={progress.percent} size={72} label={`Nivel ${progress.current.level}`} />
            <div>
              <strong>Nivel {progress.current.level} · {progress.current.name}</strong>
              <p className="small muted">{formatNumber(profile.xp)} XP · Racha más larga: {profile.longestStreak} días</p>
            </div>
          </div>
        )}
        <div className="streak-row">
          <div><strong>{profile._count.posts}</strong><span>publicaciones</span></div>
          <div><strong>{profile._count.comments}</strong><span>comentarios</span></div>
          <div><strong>{profile._count.lessonProgress}</strong><span>lecciones</span></div>
        </div>
      </section>

      <MaskSection slug={slug} memberId={profile.id} />

      <section className="panel">
        <h2 style={{ marginBottom: 12 }}>Insignias</h2>
        {profile.badges.length === 0 ? (
          <p className="muted small">Todavía sin insignias.</p>
        ) : (
          <div className="badge-grid">
            {profile.badges.map(({ badge }) => (
              <div className="badge-item" key={badge.id}>
                <span className="badge-item__icon"><BadgeIcon icon={badge.icon} /></span>
                <div>
                  <strong>{badge.name}</strong>
                  <span>{badge.description}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel panel--flush">
        <h2 style={{ padding: "18px 18px 8px" }}>Publicaciones recientes</h2>
        {profile.posts.length === 0 ? (
          <EmptyState title="Sin publicaciones por ahora" />
        ) : (
          profile.posts.map((post) => (
            <Link className="notification-row" href={`/community/${slug}/post/${post.id}`} key={post.id}>
              <span>{post.title}</span>
              <small>{timeAgo(post.createdAt)}</small>
            </Link>
          ))
        )}
      </section>
    </main>
  );
}
