import { notFound } from "next/navigation";

import { UserError } from "../action";
import { getCurrentUser } from "./session";

/**
 * Autoridad global de la plataforma. Se asigna solo por SQL y a una única cuenta:
 * un índice parcial en la base impide que exista un segundo Platform Owner.
 */
export function isPlatformOwner(user: { platformRole: string } | null | undefined) {
  return user?.platformRole === "PLATFORM_OWNER";
}

/** Para páginas: quien no es dueño ve un 404, no una pista de que el panel existe. */
export async function requirePlatformPage() {
  const user = await getCurrentUser();
  if (!isPlatformOwner(user)) notFound();
  return user!;
}

export async function requirePlatformOwner() {
  const user = await getCurrentUser();
  if (!isPlatformOwner(user)) throw new UserError("No tienes permiso para hacer esto.");
  return user!;
}
