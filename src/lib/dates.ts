import { UserError } from "./action";

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

/** Convierte una fecha `datetime-local` tomada como hora de la zona de la comunidad. */
export function zonedToUtc(local: string, timeZone: string) {
  const guess = new Date(`${local}:00Z`);
  if (Number.isNaN(guess.getTime())) throw new UserError("Elige una fecha válida.");
  const p = zonedParts(guess, timeZone);
  const shown = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  return new Date(guess.getTime() - (shown - guess.getTime()));
}

/** Valor para un `<input type="datetime-local">` mostrado en la zona de la comunidad. */
export function utcToZonedInput(date: Date | null | undefined, timeZone: string) {
  if (!date) return "";
  const p = zonedParts(date, timeZone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
