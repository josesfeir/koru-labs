import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";

export type ActionResult = { ok: boolean; message?: string; error?: string; link?: string } | null;

/** Error pensado para mostrárselo a la persona. Todo lo demás se oculta. */
export class UserError extends Error {}

export async function run(
  fn: () => Promise<string | { message: string; link?: string } | void>,
): Promise<ActionResult> {
  try {
    const result = await fn();
    return typeof result === "string" ? { ok: true, message: result } : { ok: true, ...result };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) return { ok: false, error: error.message };
    if (error instanceof ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Revisa los datos del formulario." };
    }
    console.error(error);
    return { ok: false, error: "No pudimos completar la acción. Inténtalo de nuevo." };
  }
}

export function fields(formData: FormData) {
  return Object.fromEntries(formData.entries());
}
