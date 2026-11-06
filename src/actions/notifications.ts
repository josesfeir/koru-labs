"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/src/lib/db";
import { run, type ActionResult } from "@/src/lib/action";
import { requireUser } from "@/src/lib/auth/session";

export async function markAllRead(): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    revalidatePath("/", "layout");
  });
}
