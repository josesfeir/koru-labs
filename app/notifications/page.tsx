import type { Metadata } from "next";
import Link from "next/link";

import { markAllRead } from "@/src/actions/notifications";
import { ActionForm } from "@/src/components/action-form";
import { SiteHeader } from "@/src/components/site-header";
import { EmptyState, PageHeading, SubmitButton } from "@/src/components/ui";
import { requireUser } from "@/src/lib/auth/session";
import { prisma } from "@/src/lib/db";
import { timeAgo } from "@/src/lib/format";

export const metadata: Metadata = { title: "Notificaciones" };

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 60,
  });
  const hasUnread = notifications.some((notification) => !notification.readAt);

  return (
    <>
      <SiteHeader />
      <main className="page page--narrow">
        <PageHeading title="Notificaciones">
          {hasUnread && (
            <ActionForm action={markAllRead} quiet>
              <SubmitButton variant="quiet" small>Marcar todo como leído</SubmitButton>
            </ActionForm>
          )}
        </PageHeading>
        <div className="panel panel--flush">
          {notifications.length === 0 ? (
            <EmptyState title="Estás al día">Aquí verás comentarios, niveles e insignias nuevas.</EmptyState>
          ) : (
            notifications.map((notification) => (
              <Link
                className="notification-row"
                href={notification.href}
                key={notification.id}
                data-unread={!notification.readAt || undefined}
              >
                <span>{notification.title}</span>
                <small>{timeAgo(notification.createdAt)}</small>
              </Link>
            ))
          )}
        </div>
      </main>
    </>
  );
}
