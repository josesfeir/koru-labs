"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { requireMember, requirePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { awardXp, revokeXp } from "@/src/lib/gamification/award";

/** Convierte una fecha `datetime-local` tomada como hora de la zona de la comunidad. */
function zonedToUtc(local: string, timeZone: string) {
  const guess = new Date(`${local}:00Z`);
  if (Number.isNaN(guess.getTime())) throw new UserError("Elige una fecha válida.");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(guess);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(guess.getTime() - (shown - guess.getTime()));
}

export async function createEvent(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        slug: z.string(),
        title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(140),
        description: z.string().trim().max(2000),
        location: z.string().trim().max(300),
        startsAt: z.string().min(1, "Elige la fecha de inicio."),
      })
      .parse(fields(formData));
    const { community } = await requirePermission(data.slug, "events.manage");
    await prisma.event.create({
      data: {
        communityId: community.id,
        title: data.title,
        description: data.description || null,
        location: data.location || null,
        startsAt: zonedToUtc(data.startsAt, community.timezone),
      },
    });
    revalidatePath(`/community/${data.slug}`, "layout");
    return "Evento creado.";
  });
}

export async function deleteEvent(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), eventId: z.string() }).parse(fields(formData));
    const { community } = await requirePermission(data.slug, "events.manage");
    await prisma.event.deleteMany({ where: { id: data.eventId, communityId: community.id } });
    revalidatePath(`/community/${data.slug}`, "layout");
  });
}

export async function toggleRsvp(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ slug: z.string(), eventId: z.string() }).parse(fields(formData));
    const { community, member } = await requireMember(data.slug);
    const event = await prisma.event.findFirst({ where: { id: data.eventId, communityId: community.id } });
    if (!event) throw new UserError("Este evento ya no existe.");
    if (event.startsAt < new Date()) throw new UserError("Este evento ya pasó.");
    const sourceKey = `event:${event.id}`;

    await prisma.$transaction(async (tx) => {
      const removed = await tx.eventRsvp.deleteMany({ where: { eventId: event.id, memberId: member.id } });
      if (removed.count > 0) {
        await revokeXp(tx, member.id, sourceKey, community.slug);
        return;
      }
      await tx.eventRsvp.create({ data: { eventId: event.id, memberId: member.id } });
      await awardXp(tx, {
        communityId: community.id,
        slug: community.slug,
        memberId: member.id,
        action: "EVENT_RSVP",
        sourceKey,
        timezone: community.timezone,
      });
    });
    revalidatePath(`/community/${data.slug}`, "layout");
  });
}
