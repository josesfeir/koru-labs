/**
 * Kairu es la capa temática de gamificación de Koru Hub: niveles, etapas,
 * insignias y la guía Aroki. Pertenece a la marca de la plataforma, así que
 * se apaga por completo en las comunidades con marca blanca aprobada
 * (la misma regla que `brandForCommunity`).
 */
export function kairuEnabled(community: { whiteLabel?: { status: string } | null }) {
  return community.whiteLabel?.status !== "APPROVED";
}

export const kairuStages = [
  { key: "korana", name: "Korana", subtitle: "Exploradores", levels: [1, 2] },
  { key: "manuka", name: "Manuka", subtitle: "Guerreros", levels: [3, 4] },
  { key: "tahora", name: "Tahora", subtitle: "Campeones", levels: [5, 6] },
  { key: "ranoka", name: "Ranoka", subtitle: "Líderes", levels: [7, 8, 9] },
] as const;

export type KairuStage = (typeof kairuStages)[number];

export const KAIRU_MAX_LEVEL = 9;

/** Los niveles por sobre el 9 se quedan en la última etapa. */
export function stageForLevel(level: number): KairuStage {
  return kairuStages.find((stage) => (stage.levels as readonly number[]).includes(level)) ?? kairuStages[kairuStages.length - 1];
}

export function stageIcon(stage: KairuStage) {
  return `/kairu/etapa-${stage.key}.png`;
}

/** Solo hay ilustración para los niveles 1 a 9. */
export function levelIcon(level: number) {
  return Number.isInteger(level) && level >= 1 && level <= KAIRU_MAX_LEVEL ? `/kairu/nivel-${level}.png` : null;
}

/** Cada icono de insignia existente tiene su equivalente ilustrado. */
const badgeArt: Record<string, string> = {
  award: "primera-huella",
  message: "voz-propia",
  messages: "puente",
  book: "aprendiz",
  graduation: "explorador-del-saber",
  flame: "constancia",
  star: "dominio",
  heart: "luz-compartida",
};

export function badgeIconArt(icon: string) {
  return `/kairu/insignia-${badgeArt[icon] ?? badgeArt.award}.png`;
}

export const arokiStates = [
  "neutral",
  "feliz",
  "curioso",
  "pensativo",
  "sorprendido",
  "entusiasta",
  "guia",
  "aviso",
  "exito",
  "error",
] as const;

export type ArokiState = (typeof arokiStates)[number];

export function arokiSrc(state: ArokiState) {
  return `/kairu/aroki-${state}.png`;
}

/** Cookie que recuerda que la persona ya cerró la bienvenida de Aroki en esa comunidad. */
export function arokiWelcomeCookie(slug: string) {
  return `kairu-welcome-${slug}`;
}
