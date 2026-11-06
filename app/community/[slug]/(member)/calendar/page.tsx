import type { Metadata } from "next";

import { createEvent, deleteEvent, toggleRsvp } from "@/src/actions/events";
import { ActionForm } from "@/src/components/action-form";
import { Markdown } from "@/src/components/markdown";
import { EmptyState, Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requireMember } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { formatDateTime, nowMs } from "@/src/lib/format";

export const metadata: Metadata = { title: "Calendario" };

function dateParts(date: Date, timeZone: string, locale: string) {
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", timeZone }).format(date);
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone }).format(date).replace(".", "");
  return { day, month };
}

export default async function CalendarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community, member } = await requireMember(slug);
  const manager = can(member.role, "events.manage");
  const events = await prisma.event.findMany({
    where: { communityId: community.id, startsAt: { gte: new Date(nowMs() - 6 * 3_600_000) } },
    include: {
      rsvps: { where: { memberId: member.id } },
      _count: { select: { rsvps: true } },
    },
    orderBy: { startsAt: "asc" },
    take: 50,
  });

  return (
    <main className="page page--narrow community-page stack">
      <PageHeading title="Calendario" description={`Horarios en ${community.timezone}.`} />
      {manager && (
        <details className="panel composer">
          <summary>Crear evento</summary>
          <ActionForm action={createEvent} fields={{ slug }} className="form-grid" resetOnSuccess>
            <div className="span-2">
              <Field label="Título"><input name="title" required minLength={3} maxLength={140} /></Field>
            </div>
            <Field label="Fecha y hora"><input name="startsAt" type="datetime-local" required /></Field>
            <Field label="Lugar o enlace"><input name="location" maxLength={300} /></Field>
            <div className="span-2">
              <Field label="Descripción"><textarea name="description" maxLength={2000} /></Field>
            </div>
            <div className="span-2"><SubmitButton>Crear evento</SubmitButton></div>
          </ActionForm>
        </details>
      )}
      <div className="panel panel--flush">
        {events.length === 0 ? (
          <EmptyState title="No hay eventos próximos">Cuando el equipo programe una sesión, la verás aquí.</EmptyState>
        ) : (
          events.map((event) => {
            const { day, month } = dateParts(event.startsAt, community.timezone, community.locale);
            const going = event.rsvps.length > 0;
            const upcoming = event.startsAt > new Date();
            return (
              <article className="event-row" key={event.id}>
                <div className="event-date">
                  <strong>{day}</strong>
                  <span>{month}</span>
                </div>
                <div className="stack stack--tight">
                  <h2>{event.title}</h2>
                  <p className="small muted">
                    {formatDateTime(event.startsAt, community.timezone, community.locale)}
                    {event.location && ` · ${event.location}`} · {event._count.rsvps} {event._count.rsvps === 1 ? "asistente" : "asistentes"}
                  </p>
                  {event.description && <Markdown>{event.description}</Markdown>}
                </div>
                <div className="stack stack--tight">
                  {upcoming && (
                    <ActionForm action={toggleRsvp} fields={{ slug, eventId: event.id }} quiet>
                      <SubmitButton small variant={going ? "quiet" : "primary"}>{going ? "Cancelar asistencia" : "Voy a asistir"}</SubmitButton>
                    </ActionForm>
                  )}
                  {manager && (
                    <ActionForm action={deleteEvent} fields={{ slug, eventId: event.id }} confirm="¿Eliminar este evento?" quiet>
                      <SubmitButton small variant="quiet">Eliminar</SubmitButton>
                    </ActionForm>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </main>
  );
}
