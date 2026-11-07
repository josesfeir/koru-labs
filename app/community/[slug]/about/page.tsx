import type { Metadata } from "next";
import Link from "next/link";

import { joinCommunity, leaveCommunity, requestPlan } from "@/src/actions/community";
import { ActionForm } from "@/src/components/action-form";
import { CommunityLogo } from "@/src/components/community-logo";
import { Markdown } from "@/src/components/markdown";
import { CookiePreferencesButton } from "@/src/components/meta-pixel";
import { CommunityPixel } from "@/src/components/pixels";
import { SiteHeader } from "@/src/components/site-header";
import { SubmitButton } from "@/src/components/ui";
import { brandForCommunity } from "@/src/lib/brand";
import { getActivePlanIds } from "@/src/lib/community";
import { getCommunity, getMembership, requireCommunity } from "@/src/lib/auth/guards";
import { isStaff } from "@/src/lib/auth/permissions";
import { getCurrentUser } from "@/src/lib/auth/session";
import { prisma } from "@/src/lib/db";
import { formatMoney, intervalLabels } from "@/src/lib/format";
import { isInstitution, organizationLabels } from "@/src/lib/organization";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const community = await getCommunity((await params).slug);
  return { title: community?.name ?? "Comunidad", description: community?.tagline ?? undefined };
}

export default async function AboutPage({ params }: Props) {
  const { slug } = await params;
  const community = await requireCommunity(slug);
  const user = await getCurrentUser();
  const member = await getMembership(community.id);
  const [memberCount, courseCount, plans, activePlanIds] = await Promise.all([
    prisma.communityMember.count({ where: { communityId: community.id, status: "ACTIVE" } }),
    prisma.course.count({ where: { communityId: community.id, status: "PUBLISHED" } }),
    prisma.plan.findMany({ where: { communityId: community.id, active: true }, orderBy: { amount: "asc" } }),
    member ? getActivePlanIds(member.id) : [],
  ]);

  const needsPlan = community.joinPolicy === "PAID" && !(member && isStaff(member.role)) && activePlanIds.length === 0;
  const canEnter = member?.status === "ACTIVE" && !needsPlan;
  const pendingPlans = member
    ? await prisma.subscription.findMany({ where: { memberId: member.id, status: "PENDING" }, select: { planId: true } })
    : [];
  const pendingIds = new Set(pendingPlans.map((plan) => plan.planId));
  const next = `/community/${slug}/about`;
  const brand = community.whiteLabel?.status === "APPROVED" ? brandForCommunity(community) : undefined;

  return (
    <>
      <SiteHeader brand={brand} />
      <main className="page page--narrow">
        {community.coverUrl && (
          <div className="about-cover">
            {/* eslint-disable-next-line @next/next/no-img-element -- URL externa configurada por la comunidad */}
            <img src={community.coverUrl} alt="" referrerPolicy="no-referrer" />
          </div>
        )}
        <div className="about-head">
          <CommunityLogo community={community} large />
          <div>
            <h1>{community.name}</h1>
            {community.tagline && <p className="muted">{community.tagline}</p>}
            <p className="small muted">
              {memberCount} {memberCount === 1 ? "miembro" : "miembros"} · {courseCount} {courseCount === 1 ? "curso" : "cursos"}
            </p>
            {(isInstitution(community.organizationType) || community.verifiedAt) && (
              <div className="row" style={{ marginTop: 6 }}>
                {isInstitution(community.organizationType) && <span className="tag">{organizationLabels[community.organizationType]}</span>}
                {community.verifiedAt && <span className="tag tag--ok">Verificada</span>}
              </div>
            )}
          </div>
        </div>

        <div className="panel stack" style={{ marginBottom: 20 }}>
          {canEnter ? (
            <Link className="button button--primary" href={`/community/${slug}`}>Entrar a la comunidad</Link>
          ) : member?.status === "SUSPENDED" ? (
            <p className="notice notice--error">Tu acceso a esta comunidad está suspendido.</p>
          ) : member?.status === "PENDING" && pendingIds.size === 0 ? (
            <p className="notice notice--info">Tu solicitud está en revisión.</p>
          ) : community.joinPolicy === "PAID" ? (
            <div>
              <h2 style={{ marginBottom: 12 }}>Elige un plan</h2>
              {plans.length === 0 && <p className="muted">Esta comunidad aún no publica planes.</p>}
              {plans.map((plan) => (
                <div className="plan-row" key={plan.id}>
                  <div>
                    <strong>{plan.name}</strong>
                    <p className="small muted">
                      {formatMoney(Number(plan.amount), plan.currency, community.locale)} {intervalLabels[plan.interval]}
                    </p>
                    {plan.description && <p className="small muted">{plan.description}</p>}
                  </div>
                  {pendingIds.has(plan.id) ? (
                    <span className="tag tag--copper">Solicitud en revisión</span>
                  ) : user ? (
                    <ActionForm action={requestPlan} fields={{ slug, planId: plan.id }}>
                      <SubmitButton small>Solicitar acceso</SubmitButton>
                    </ActionForm>
                  ) : (
                    <Link className="button button--primary button--small" href={`/login?next=${encodeURIComponent(next)}`}>Entrar para solicitar</Link>
                  )}
                </div>
              ))}
              {plans.length > 0 && (
                <p className="small muted" style={{ marginTop: 12 }}>
                  El pago en línea llegará pronto. Por ahora, el equipo de la comunidad confirma tu acceso.
                </p>
              )}
            </div>
          ) : user ? (
            <ActionForm action={joinCommunity} fields={{ slug }}>
              <SubmitButton>{community.joinPolicy === "OPEN" ? "Unirme a la comunidad" : "Solicitar unirme"}</SubmitButton>
            </ActionForm>
          ) : (
            <Link className="button button--primary" href={`/register?next=${encodeURIComponent(next)}`}>Crear cuenta para unirme</Link>
          )}
        </div>

        {community.description && (
          <section className="panel" style={{ marginBottom: 20 }}>
            <h2 style={{ marginBottom: 10 }}>Acerca de</h2>
            <Markdown>{community.description}</Markdown>
          </section>
        )}
        {community.rules && (
          <section className="panel" style={{ marginBottom: 20 }}>
            <h2 style={{ marginBottom: 10 }}>Reglas</h2>
            <Markdown>{community.rules}</Markdown>
          </section>
        )}
        {member?.status === "ACTIVE" && member.role !== "OWNER" && (
          <ActionForm action={leaveCommunity} fields={{ slug }} confirm="¿Quieres salir de esta comunidad? Conservaremos tu progreso si vuelves.">
            <SubmitButton variant="quiet" small>Salir de la comunidad</SubmitButton>
          </ActionForm>
        )}
        {community.metaPixel?.enabled && (
          <p className="small muted" style={{ marginTop: 20 }}><CookiePreferencesButton /></p>
        )}
      </main>
      <CommunityPixel
        communityId={community.id}
        path={next}
        brandName={brand?.name ?? community.name}
        content={{ content_name: community.name, content_category: "community", content_ids: [community.id] }}
      />
    </>
  );
}
