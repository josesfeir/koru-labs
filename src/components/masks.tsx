/* eslint-disable @next/next/no-img-element -- ilustraciones estáticas de /public/kairu */
import { Lock } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

import { requireMember } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { formatNumber } from "@/src/lib/format";
import { memberMasks } from "@/src/lib/gamification/masks";
import { kairuEnabled } from "@/src/lib/kairu";
import { masks, maskSrc, type MaskState } from "@/src/lib/kairu-masks";

import { MaskCelebration } from "./mask-celebration";

/** A color si está ganada; si no, su silueta con candado, hecha con la misma imagen. */
export function MaskArt({ mask, size }: { mask: Pick<MaskState, "key" | "aura" | "unlocked">; size: number }) {
  const style = { width: size, height: size, "--aura": mask.aura, "--mask-art": `url(${maskSrc(mask.key)})` } as CSSProperties;
  if (mask.unlocked) {
    return (
      <span className="mask-art" data-unlocked style={style}>
        <img src={maskSrc(mask.key)} alt="" width={size} height={size} />
      </span>
    );
  }
  return (
    <span className="mask-art" style={style}>
      <span className="mask-art__shadow" />
      <Lock className="mask-art__lock" size={Math.max(12, Math.round(size * 0.24))} aria-hidden />
    </span>
  );
}

export function MaskGrid({ states }: { states: readonly MaskState[] }) {
  return (
    <ul className="mask-grid">
      {states.map((mask) => (
        <li className="mask-item" key={mask.key} data-unlocked={mask.unlocked || undefined}>
          <MaskArt mask={mask} size={104} />
          <strong>{mask.title}</strong>
          <span className="mask-item__goal">{mask.goal}</span>
          {mask.unlocked ? (
            <span className="tag tag--ok">Desbloqueada</span>
          ) : (
            <span className="mask-item__progress">
              <span className="kairu-bar" aria-hidden><span style={{ width: `${mask.percent}%` }} /></span>
              <span className="tabular">{formatNumber(mask.value)} de {formatNumber(mask.target)}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

async function gamificationOn(communityId: string) {
  const config = await prisma.gamificationConfig.findUnique({ where: { communityId }, select: { enabled: true } });
  return config?.enabled ?? false;
}

/** Sección completa. En el perfil de otra persona solo se muestran las que ya ganó. */
export async function MaskSection({ slug, memberId }: { slug: string; memberId?: string }) {
  const { community, member } = await requireMember(slug);
  if (!kairuEnabled(community) || !(await gamificationOn(community.id))) return null;
  const own = !memberId || memberId === member.id;
  const states = await memberMasks(prisma, memberId ?? member.id);
  const unlocked = states.filter((mask) => mask.unlocked);
  return (
    <section className="panel" id="mascaras">
      <div className="panel__head">
        <h2>Máscaras</h2>
        <span className="small muted">{unlocked.length} de {states.length}</span>
      </div>
      {own ? (
        <MaskGrid states={states} />
      ) : unlocked.length > 0 ? (
        <MaskGrid states={unlocked} />
      ) : (
        <p className="muted small">Todavía sin máscaras desbloqueadas.</p>
      )}
    </section>
  );
}

export async function RailMasks({ slug }: { slug: string }) {
  const { community, member } = await requireMember(slug);
  if (!kairuEnabled(community) || !(await gamificationOn(community.id))) return null;
  const states = await memberMasks(prisma, member.id);
  return (
    <section className="panel">
      <div className="panel__head">
        <h2>Tus máscaras</h2>
        <Link className="link small" href={`/community/${slug}/leaderboard#mascaras`}>Ver todas</Link>
      </div>
      <ul className="mask-strip">
        {states.map((mask) => (
          <li key={mask.key} title={`${mask.title}: ${mask.goal}`}>
            <MaskArt mask={mask} size={44} />
            <span className="sr-only">{mask.title}, {mask.unlocked ? "desbloqueada" : `bloqueada, ${mask.value} de ${mask.target}`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Máscaras ganadas que la persona todavía no ha visto. */
export async function PendingMaskCelebration({ slug }: { slug: string }) {
  const { community, member } = await requireMember(slug);
  if (!kairuEnabled(community) || !(await gamificationOn(community.id))) return null;
  const rows = await prisma.memberMask.findMany({
    where: { memberId: member.id, seenAt: null },
    orderBy: { unlockedAt: "asc" },
  });
  const pending = rows.flatMap((row) => masks.find((mask) => mask.key === row.mask) ?? []);
  return pending.length > 0 ? <MaskCelebration slug={slug} pending={pending} /> : null;
}
