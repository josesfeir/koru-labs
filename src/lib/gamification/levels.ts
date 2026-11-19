export type LevelDefinition = { level: number; name: string; xpRequired: number };

export const defaultLevels: LevelDefinition[] = [
  { level: 1, name: "Explorador", xpRequired: 0 },
  { level: 2, name: "Rastreador", xpRequired: 30 },
  { level: 3, name: "Guerrero", xpRequired: 80 },
  { level: 4, name: "Guardián", xpRequired: 170 },
  { level: 5, name: "Veterano", xpRequired: 320 },
  { level: 6, name: "Campeón", xpRequired: 600 },
  { level: 7, name: "Vencedor", xpRequired: 1100 },
  { level: 8, name: "Maestro", xpRequired: 2000 },
  { level: 9, name: "Gran Líder", xpRequired: 3600 },
];

export const defaultBadges = [
  { name: "Primera voz", description: "Publicaste por primera vez", icon: "message", rule: "POSTS", threshold: 1 },
  { name: "Conversador", description: "Dejaste 25 comentarios", icon: "messages", rule: "COMMENTS", threshold: 25 },
  { name: "Inspiración", description: "Recibiste 50 me gusta", icon: "heart", rule: "LIKES_RECEIVED", threshold: 50 },
  { name: "Aprendiz", description: "Completaste 10 lecciones", icon: "book", rule: "LESSONS_COMPLETED", threshold: 10 },
  { name: "Graduación", description: "Terminaste tu primer curso", icon: "graduation", rule: "COURSES_COMPLETED", threshold: 1 },
  { name: "Constancia", description: "Mantuviste una racha de 7 días", icon: "flame", rule: "STREAK_DAYS", threshold: 7 },
] as const;

export function sortLevels(levels: readonly LevelDefinition[]) {
  return [...levels].sort((a, b) => a.level - b.level);
}

export function levelForXp(levels: readonly LevelDefinition[], xp: number) {
  const sorted = sortLevels(levels);
  let current = sorted[0];
  for (const level of sorted) if (xp >= level.xpRequired) current = level;
  return current;
}

export function levelProgress(levels: readonly LevelDefinition[], xp: number) {
  const sorted = sortLevels(levels);
  const current = levelForXp(sorted, xp);
  const next = sorted.find((level) => level.level > current.level) ?? null;
  if (!next) return { current, next, percent: 100, remaining: 0 };
  const span = next.xpRequired - current.xpRequired;
  const percent = Math.floor(((xp - current.xpRequired) / span) * 100);
  return { current, next, percent: Math.max(0, percent), remaining: next.xpRequired - xp };
}

export function levelThresholdsAreValid(levels: readonly LevelDefinition[]) {
  const sorted = sortLevels(levels);
  return (
    sorted[0]?.xpRequired === 0 &&
    sorted.every((level, i) => i === 0 || level.xpRequired > sorted[i - 1].xpRequired)
  );
}

/** Día calendario en la zona horaria de la comunidad, para contar rachas correctamente. */
export function dayKey(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function nextStreak(lastDay: string | null, today: string, current: number) {
  if (lastDay === today) return current;
  if (!lastDay) return 1;
  const gap = (Date.parse(today) - Date.parse(lastDay)) / 86_400_000;
  return gap === 1 ? current + 1 : 1;
}
