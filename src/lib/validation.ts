import { z } from "zod";

/** Las imágenes y enlaces externos solo se aceptan por https. */
export const optionalHttpsUrl = z
  .string()
  .trim()
  .refine((value) => {
    if (!value) return true;
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "La URL debe ser válida y empezar con https://")
  .transform((value) => value || null);

export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Elige un color válido.");

export const checkbox = z
  .union([z.literal("on"), z.literal("")])
  .optional()
  .transform((value) => value === "on");

export const positiveInt = (message: string, max = 100000) =>
  z.coerce.number({ error: message }).int(message).min(0, message).max(max, message);
