import { Clock } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { createPlan, reviewSubscription, togglePlan } from "@/src/actions/admin-plans";
import { ActionForm } from "@/src/components/action-form";
import { Avatar, EmptyState, Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { formatDate, formatMoney, intervalLabels } from "@/src/lib/format";
import { paymentsEnabled } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Planes y pagos" };

const statusLabels: Record<string, string> = {
  PENDING: "Por activar",
  ACTIVE: "Activa",
  CANCELLED: "Cancelada",
  EXPIRED: "Vencida",
  PAUSED: "En pausa",
  PAST_DUE: "Con atraso",
};

export default async function PlansPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community, member } = await requirePagePermission(slug, "billing.read");
  if (!paymentsEnabled(community.organizationType)) redirect(`/community/${slug}/admin`);
  const canManage = can(member.role, "billing.manage");
  const [plans, subscriptions] = await Promise.all([
    prisma.plan.findMany({
      where: { communityId: community.id },
      include: { _count: { select: { subscriptions: { where: { status: "ACTIVE" } } } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.subscription.findMany({
      where: { communityId: community.id, status: { in: ["PENDING", "ACTIVE"] } },
      include: { plan: true, member: { include: { user: { select: { name: true, email: true, image: true } } } } },
      orderBy: [{ status: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
  ]);

  return (
    <>
      <PageHeading title="Planes y pagos" description={`Precios en ${community.currency}.`} />
      <section className="panel pending-note" style={{ marginBottom: 20 }}>
        <Clock size={20} aria-hidden />
        <div>
          <h2>Pasarela de pago pendiente</h2>
          <p className="small muted">
            Mercado Pago aún no está conectado, así que aquí no se cobra dinero. Tus miembros solicitan un plan y tú activas el acceso después de recibir el pago por tu cuenta.
          </p>
        </div>
      </section>
      <div className="two-col">
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>Planes</h2>
          {plans.length === 0 && <p className="small muted">Crea un plan para vender acceso a tu comunidad o a un curso.</p>}
          {plans.map((plan) => (
            <div className="plan-row" key={plan.id}>
              <div>
                <strong>{plan.name}</strong>
                <p className="small muted">
                  {formatMoney(Number(plan.amount), plan.currency, community.locale)} {intervalLabels[plan.interval]} · {plan._count.subscriptions} activas
                </p>
              </div>
              {canManage && (
                <ActionForm action={togglePlan} fields={{ slug, planId: plan.id }} quiet>
                  <SubmitButton small variant="quiet">{plan.active ? "Desactivar" : "Activar"}</SubmitButton>
                </ActionForm>
              )}
            </div>
          ))}
        </section>
        {canManage && (
          <section className="panel">
            <h2 style={{ marginBottom: 12 }}>Plan nuevo</h2>
            <ActionForm action={createPlan} fields={{ slug }} className="stack" resetOnSuccess>
              <Field label="Nombre"><input name="name" required maxLength={60} /></Field>
              <Field label="Descripción"><textarea name="description" maxLength={500} style={{ minHeight: 70 }} /></Field>
              <div className="form-grid">
                <Field label={`Precio (${community.currency})`}><input name="amount" type="number" min={1} step="any" required /></Field>
                <Field label="Frecuencia">
                  <select name="interval" defaultValue="MONTHLY">
                    <option value="MONTHLY">Mensual</option>
                    <option value="QUARTERLY">Trimestral</option>
                    <option value="YEARLY">Anual</option>
                    <option value="ONE_TIME">Pago único</option>
                  </select>
                </Field>
              </div>
              <div><SubmitButton>Crear plan</SubmitButton></div>
            </ActionForm>
          </section>
        )}
      </div>

      <section className="panel panel--flush" style={{ marginTop: 20 }}>
        <h2 style={{ padding: "18px 16px 6px" }}>Suscripciones</h2>
        {subscriptions.length === 0 ? (
          <EmptyState title="Aún no hay suscripciones" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Persona</th><th>Plan</th><th>Estado</th><th>Vence</th><th>Acciones</th></tr></thead>
              <tbody>
                {subscriptions.map((subscription) => (
                  <tr key={subscription.id}>
                    <td>
                      <span className="person">
                        <Avatar name={subscription.member.user.name} image={subscription.member.user.image} size="small" />
                        <span><strong>{subscription.member.user.name}</strong><small>{subscription.member.user.email}</small></span>
                      </span>
                    </td>
                    <td>{subscription.plan.name}</td>
                    <td><span className={`tag${subscription.status === "ACTIVE" ? " tag--ok" : " tag--copper"}`}>{statusLabels[subscription.status]}</span></td>
                    <td className="small muted">{subscription.currentPeriodEnd ? formatDate(subscription.currentPeriodEnd, community.timezone) : "Sin vencimiento"}</td>
                    <td>
                      {canManage && (
                        <div className="row">
                          {subscription.status === "PENDING" && (
                            <ActionForm action={reviewSubscription} fields={{ slug, subscriptionId: subscription.id, decision: "activate" }} confirm="¿Confirmas que recibiste el pago por fuera de la plataforma?" quiet>
                              <SubmitButton small>Activar</SubmitButton>
                            </ActionForm>
                          )}
                          <ActionForm action={reviewSubscription} fields={{ slug, subscriptionId: subscription.id, decision: "cancel" }} confirm="¿Cancelar esta suscripción?" quiet>
                            <SubmitButton small variant="quiet">Cancelar</SubmitButton>
                          </ActionForm>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
