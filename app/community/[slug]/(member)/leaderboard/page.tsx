import type { Metadata } from "next";
import Link from "next/link";

import { KairuLadder } from "@/src/components/kairu";
import { MaskSection } from "@/src/components/masks";
import { LevelCard } from "@/src/components/member-rail";
import { Avatar, BadgeIcon, EmptyState, LevelChip, PageHeading } from "@/src/components/ui";
import { requireMember } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { formatNumber } from "@/src/lib/format";
import { getLeaderboard, type LeaderboardWindow } from "@/src/lib/gamification/queries";
import { sortLevels } from "@/src/lib/gamification/levels";
import { kairuEnabled } from "@/src/lib/kairu";

export const metadata: Metadata = { title: "Ranking" };

const windows: [LeaderboardWindow, string][] = [["7d", "7 días"], ["30d", "30 días"], ["all", "Histórico"]];

export default async function LeaderboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ window?: string }>;
}) {
  const { slug } = await params;
  const requested = (await searchParams).window;
  const window: LeaderboardWindow = requested === "7d" || requested === "all" ? requested : "30d";
  const { community, member } = await requireMember(slug);
  const [leaders, levels, badges, owned, config] = await Promise.all([
    getLeaderboard(community.id, window),
    prisma.level.findMany({ where: { communityId: community.id } }),
    prisma.badge.findMany({ where: { communityId: community.id, active: true }, orderBy: { createdAt: "asc" } }),
    prisma.memberBadge.findMany({ where: { memberId: member.id } }),
    prisma.gamificationConfig.findUnique({ where: { communityId: community.id } }),
  ]);
  const ownedIds = new Set(owned.map((badge) => badge.badgeId));
  const kairu = kairuEnabled(community);

  const ways = config
    ? [
        ["Publicar", config.xpPost],
        ["Comentar", config.xpComment],
        ["Recibir un me gusta", config.xpLikeReceived],
        ["Completar una lección", config.xpLesson],
        ["Aprobar un cuestionario", config.xpQuiz],
        ["Terminar un curso", config.xpCourse],
        ["Confirmar asistencia", config.xpEvent],
      ]
    : [];

  return (
    <main className="page community-page">
      <PageHeading title="Ranking" description="Cada aporte a la comunidad suma puntos." />
      <div className="with-rail">
        <div className="stack">
          <nav className="tabs" aria-label="Periodo" style={{ marginBottom: 0 }}>
            {windows.map(([value, label]) => (
              <Link key={value} href={`/community/${slug}/leaderboard?window=${value}`} aria-current={window === value ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="panel panel--flush">
            {leaders.length === 0 ? (
              <EmptyState title="Nadie ha sumado puntos en este periodo">Publica, comenta o completa una lección para aparecer aquí.</EmptyState>
            ) : (
              <div className="rank-list">
                {leaders.map((leader, index) => (
                  <Link
                    className="rank-row"
                    href={`/community/${slug}/members/${leader.id}`}
                    key={leader.id}
                    data-place={index + 1}
                    data-me={leader.id === member.id || undefined}
                  >
                    <span className="rank-row__place">{index + 1}</span>
                    <span className="person">
                      <Avatar name={leader.user.name} image={leader.user.image} size="small" />
                      <strong>{leader.user.name}</strong>
                      <LevelChip level={leader.level} />
                    </span>
                    <span className="rank-row__points">{formatNumber(leader.points)} XP</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <MaskSection slug={slug} />

          <section className="panel">
            <h2 style={{ marginBottom: 12 }}>Insignias</h2>
            <div className="badge-grid">
              {badges.map((badge) => (
                <div className="badge-item" key={badge.id} data-locked={!ownedIds.has(badge.id) || undefined}>
                  <span className="badge-item__icon"><BadgeIcon icon={badge.icon} /></span>
                  <div>
                    <strong>{badge.name}</strong>
                    <span>{badge.description}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="rail">
          <LevelCard slug={slug} />
          <section className="panel">
            <h2 style={{ marginBottom: 8 }}>{kairu ? "Etapas y niveles" : "Niveles"}</h2>
            {kairu ? (
              <KairuLadder levels={sortLevels(levels)} current={member.level} />
            ) : (
              <div className="level-ladder">
                {sortLevels(levels).map((level) => (
                  <div key={level.level} data-current={level.level === member.level || undefined}>
                    <span>{level.level}. {level.name}</span>
                    <span className="tabular">{formatNumber(level.xpRequired)} XP</span>
                  </div>
                ))}
              </div>
            )}
          </section>
          {config?.enabled && (
            <section className="panel">
              <h2 style={{ marginBottom: 8 }}>Cómo ganar XP</h2>
              <div className="level-ladder">
                {ways.map(([label, points]) => (
                  <div key={label}><span>{label}</span><span className="tabular">+{points}</span></div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
