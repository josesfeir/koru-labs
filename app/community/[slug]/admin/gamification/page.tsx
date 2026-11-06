import type { Metadata } from "next";

import { createBadge, toggleBadge, updateGamification, updateLevels } from "@/src/actions/admin-settings";
import { ActionForm } from "@/src/components/action-form";
import { BadgeIcon, badgeIconOptions, Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { sortLevels } from "@/src/lib/gamification/levels";

export const metadata: Metadata = { title: "Gamificación" };

const ruleLabels = {
  POSTS: "Publicaciones",
  COMMENTS: "Comentarios",
  LIKES_RECEIVED: "Me gusta recibidos",
  LESSONS_COMPLETED: "Lecciones completadas",
  COURSES_COMPLETED: "Cursos terminados",
  STREAK_DAYS: "Días de racha",
  LEVEL: "Nivel alcanzado",
  MANUAL: "Entrega manual",
} as const;

export default async function GamificationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community } = await requirePagePermission(slug, "gamification.manage");
  const [config, levels, badges] = await Promise.all([
    prisma.gamificationConfig.findUniqueOrThrow({ where: { communityId: community.id } }),
    prisma.level.findMany({ where: { communityId: community.id } }),
    prisma.badge.findMany({
      where: { communityId: community.id },
      include: { _count: { select: { holders: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const rules = [
    ["xpPost", "Publicar", config.xpPost],
    ["xpComment", "Comentar", config.xpComment],
    ["xpLikeReceived", "Recibir un me gusta", config.xpLikeReceived],
    ["xpLesson", "Completar una lección", config.xpLesson],
    ["xpQuiz", "Aprobar un cuestionario", config.xpQuiz],
    ["xpCourse", "Terminar un curso", config.xpCourse],
    ["xpEvent", "Confirmar asistencia", config.xpEvent],
  ] as const;

  return (
    <>
      <PageHeading title="Gamificación" description="Define qué vale la pena premiar en tu comunidad." />
      <div className="two-col">
        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Puntos por acción</h2>
          <ActionForm action={updateGamification} fields={{ slug }} className="stack">
            <label className="check">
              <input type="checkbox" name="enabled" defaultChecked={config.enabled} />
              Gamificación activa
            </label>
            <div className="form-grid">
              {rules.map(([name, label, value]) => (
                <Field label={label} key={name}>
                  <input name={name} type="number" min={0} max={1000} defaultValue={value} required />
                </Field>
              ))}
              <Field label="Tope social en 24 horas" hint="Limita el XP por publicar, comentar y recibir me gusta.">
                <input name="socialDailyCap" type="number" min={0} max={1000} defaultValue={config.socialDailyCap} required />
              </Field>
            </div>
            <div><SubmitButton>Guardar reglas</SubmitButton></div>
          </ActionForm>
        </section>

        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Niveles</h2>
          <ActionForm action={updateLevels} fields={{ slug }} className="stack stack--tight">
            {sortLevels(levels).map((level) => (
              <div className="row" style={{ flexWrap: "nowrap" }} key={level.level}>
                <span className="level-chip">{level.level}</span>
                <input name={`name-${level.level}`} defaultValue={level.name} aria-label={`Nombre del nivel ${level.level}`} required />
                <input
                  name={`xp-${level.level}`}
                  type="number"
                  min={0}
                  defaultValue={level.xpRequired}
                  aria-label={`XP del nivel ${level.level}`}
                  style={{ maxWidth: 110 }}
                  required
                />
              </div>
            ))}
            <p className="small muted">Cada nivel debe pedir más XP que el anterior. Al guardar se recalcula el nivel de todos.</p>
            <div><SubmitButton variant="quiet">Guardar niveles</SubmitButton></div>
          </ActionForm>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 20 }}>
        <h2 style={{ marginBottom: 12 }}>Insignias</h2>
        <div className="badge-grid" style={{ marginBottom: 20 }}>
          {badges.map((badge) => (
            <div className="badge-item" key={badge.id} data-locked={!badge.active || undefined}>
              <span className="badge-item__icon"><BadgeIcon icon={badge.icon} /></span>
              <div className="stack stack--tight" style={{ gap: 4, minWidth: 0 }}>
                <div>
                  <strong>{badge.name}</strong>
                  <span>{ruleLabels[badge.rule]}{badge.rule !== "MANUAL" && `: ${badge.threshold}`} · {badge._count.holders} {badge._count.holders === 1 ? "persona" : "personas"}</span>
                </div>
                <ActionForm action={toggleBadge} fields={{ slug, badgeId: badge.id }} quiet>
                  <SubmitButton small variant="quiet">{badge.active ? "Desactivar" : "Activar"}</SubmitButton>
                </ActionForm>
              </div>
            </div>
          ))}
        </div>
        <ActionForm action={createBadge} fields={{ slug }} className="form-grid" resetOnSuccess>
          <Field label="Nombre"><input name="name" required maxLength={40} /></Field>
          <Field label="Descripción"><input name="description" required maxLength={140} /></Field>
          <Field label="Icono">
            <select name="icon" defaultValue="award">
              {badgeIconOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="Se gana por">
            <select name="rule" defaultValue="POSTS">
              {Object.entries(ruleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="Meta"><input name="threshold" type="number" min={0} defaultValue={10} required /></Field>
          <div style={{ alignSelf: "flex-end" }}><SubmitButton variant="quiet">Crear insignia</SubmitButton></div>
        </ActionForm>
      </section>
    </>
  );
}
