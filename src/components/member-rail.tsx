import { Flame } from "lucide-react";
import Link from "next/link";

import { requireMember } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { formatDateTime, formatNumber } from "@/src/lib/format";
import { levelProgress } from "@/src/lib/gamification/levels";
import { getLeaderboard } from "@/src/lib/gamification/queries";
import { kairuEnabled } from "@/src/lib/kairu";

import { KoruProgress } from "./brand";
import { KairuLevel } from "./kairu";
import { LevelChip } from "./ui";

export async function LevelCard({ slug }: { slug: string }) {
  const { community, member } = await requireMember(slug);
  const levels = await prisma.level.findMany({ where: { communityId: community.id } });
  const badges = await prisma.memberBadge.count({ where: { memberId: member.id } });
  const progress = levelProgress(levels, member.xp);
  const label = progress.next
    ? `Nivel ${progress.current.level}, ${progress.percent}% hacia el nivel ${progress.next.level}`
    : `Nivel máximo, ${progress.current.level}`;

  const detail = progress.next
    ? `${formatNumber(member.xp)} XP · te faltan ${formatNumber(progress.remaining)} para ${progress.next.name}`
    : `${formatNumber(member.xp)} XP · llegaste al nivel más alto`;

  return (
    <section className="panel" aria-label="Tu progreso">
      {kairuEnabled(community) ? (
        <KairuLevel level={progress.current.level} name={progress.current.name} percent={progress.percent} detail={detail} />
      ) : (
      <div className="level-card">
        <KoruProgress percent={progress.percent} label={label} />
        <div>
          <strong>Nivel {progress.current.level} · {progress.current.name}</strong>
          <p className="small muted">
            {progress.next ? `Te faltan ${formatNumber(progress.remaining)} XP para ${progress.next.name}` : "Llegaste al nivel más alto"}
          </p>
        </div>
      </div>
      )}
      <div className="streak-row">
        <div><strong>{formatNumber(member.xp)}</strong><span>XP</span></div>
        <div><strong><Flame size={15} aria-hidden style={{ display: "inline", marginTop: -3 }} /> {member.streakDays}</strong><span>{member.streakDays === 1 ? "día" : "días"} de racha</span></div>
        <div><strong>{badges}</strong><span>insignias</span></div>
      </div>
    </section>
  );
}

export async function RailLeaderboard({ slug }: { slug: string }) {
  const { community } = await requireMember(slug);
  const leaders = await getLeaderboard(community.id, "30d", 5);
  return (
    <section className="panel">
      <div className="panel__head">
        <h2>Ranking del mes</h2>
        <Link className="link small" href={`/community/${slug}/leaderboard`}>Ver todo</Link>
      </div>
      {leaders.length === 0 ? (
        <p className="small muted">Nadie ha sumado puntos este mes. Publica algo y empieza tú.</p>
      ) : (
        <div className="rank-list compact-rank">
          {leaders.map((leader, index) => (
            <Link className="rank-row" href={`/community/${slug}/members/${leader.id}`} key={leader.id} data-place={index + 1}>
              <span className="rank-row__place">{index + 1}</span>
              <span className="row" style={{ flexWrap: "nowrap", minWidth: 0 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{leader.user.name}</span>
                <LevelChip level={leader.level} />
              </span>
              <span className="rank-row__points">{formatNumber(leader.points)}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

export async function RailNextEvent({ slug }: { slug: string }) {
  const { community } = await requireMember(slug);
  const event = await prisma.event.findFirst({
    where: { communityId: community.id, startsAt: { gte: new Date() } },
    orderBy: { startsAt: "asc" },
  });
  if (!event) return null;
  return (
    <section className="panel">
      <h2 style={{ marginBottom: 8 }}>Próximo evento</h2>
      <p style={{ fontWeight: 700, color: "var(--ink)" }}>{event.title}</p>
      <p className="small muted">{formatDateTime(event.startsAt, community.timezone, community.locale)}</p>
      <Link className="link small" href={`/community/${slug}/calendar`}>Ver calendario</Link>
    </section>
  );
}
