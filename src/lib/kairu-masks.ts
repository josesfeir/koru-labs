/**
 * Máscaras de Kairu: cada una es un logro. Se ven bloqueadas, con su avance,
 * hasta que la persona cumple la meta. Archivo sin dependencias de servidor.
 */
export const maskMetrics = [
  "streakDays",
  "lessons",
  "courses",
  "assessments",
  "posts",
  "comments",
  "likes",
  "level",
] as const;

export type MaskMetric = (typeof maskMetrics)[number];
export type MaskValues = Record<MaskMetric, number>;

export type MaskDefinition = {
  key: string;
  /** Logro que representa. */
  title: string;
  /** Qué hay que hacer para desbloquearla. */
  goal: string;
  metric: MaskMetric;
  target: number;
  /** Color del aura al estar desbloqueada. */
  aura: string;
};

export const masks: readonly MaskDefinition[] = [
  { key: "volcan", title: "Entrar seguido", goal: "Entra 7 días seguidos", metric: "streakDays", target: 7, aura: "#ff7a1a" },
  { key: "helecho", title: "Ver lecciones", goal: "Completa 10 lecciones", metric: "lessons", target: 10, aura: "#7ec83a" },
  { key: "montana", title: "Ver cursos", goal: "Termina 1 curso", metric: "courses", target: 1, aura: "#a7b0b8" },
  { key: "sol", title: "Aprobar evaluaciones", goal: "Aprueba 5 evaluaciones", metric: "assessments", target: 5, aura: "#f5b23a" },
  { key: "ave", title: "Publicar", goal: "Haz 1 publicación", metric: "posts", target: 1, aura: "#e9c9a0" },
  { key: "caracola", title: "Comentar", goal: "Escribe 25 comentarios", metric: "comments", target: 25, aura: "#2fc1cf" },
  { key: "flor", title: "Recibir me gusta", goal: "Recibe 50 me gusta", metric: "likes", target: 50, aura: "#f0483e" },
  { key: "ola", title: "Subir de nivel", goal: "Llega al nivel 5", metric: "level", target: 5, aura: "#35b6e6" },
];

export function maskSrc(key: string) {
  return `/kairu/mascara-${key}.png`;
}

export type MaskState = MaskDefinition & { value: number; percent: number; unlocked: boolean };

/** Una máscara ganada no se pierde, aunque después baje la métrica (por ejemplo, al borrar una publicación). */
export function maskStates(values: MaskValues, earned: ReadonlySet<string>): MaskState[] {
  return masks.map((mask) => {
    const unlocked = earned.has(mask.key) || values[mask.metric] >= mask.target;
    const value = unlocked ? mask.target : Math.max(0, Math.min(values[mask.metric], mask.target));
    return { ...mask, value, unlocked, percent: Math.floor((value / mask.target) * 100) };
  });
}

/** Máscaras cuya meta ya se cumple y que todavía no se han registrado. */
export function newlyEarned(values: MaskValues, earned: ReadonlySet<string>) {
  return masks.filter((mask) => !earned.has(mask.key) && values[mask.metric] >= mask.target);
}
