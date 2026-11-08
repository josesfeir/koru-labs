/**
 * Corrección de evaluaciones. Funciones puras: no tocan la base y se prueban aparte.
 */

export const questionTypes = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER", "ESSAY"] as const;
export type QuestionType = (typeof questionTypes)[number];

export const questionTypeLabels: Record<QuestionType, string> = {
  SINGLE_CHOICE: "Alternativas (una correcta)",
  MULTIPLE_CHOICE: "Selección múltiple",
  TRUE_FALSE: "Verdadero o falso",
  SHORT_ANSWER: "Respuesta corta",
  ESSAY: "Desarrollo",
};

export const assessmentStatusLabels = { DRAFT: "Borrador", PUBLISHED: "Publicada", CLOSED: "Cerrada" } as const;

export const TRUE_FALSE_OPTIONS = ["Verdadero", "Falso"];

export type Question = {
  id: string;
  type: QuestionType;
  prompt: string;
  options: unknown;
  correct: unknown;
  points: number;
  explanation?: string | null;
};

export type Answer = number | number[] | string;
export type Answers = Record<string, Answer>;
export type Scores = Record<string, number>;

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const numbers = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is number => Number.isInteger(item)) : [];

export function optionsOf(question: Pick<Question, "type" | "options">) {
  return question.type === "TRUE_FALSE" ? TRUE_FALSE_OPTIONS : strings(question.options);
}

/** Sin tildes, mayúsculas ni espacios extra: "  Revolución  Francesa" = "revolucion francesa". */
export function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function needsManualGrading(question: Pick<Question, "type">) {
  return question.type === "ESSAY";
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Puntaje automático de una pregunta, o null si la corrige una persona. */
export function scoreQuestion(question: Question, answer: Answer | undefined): number | null {
  if (needsManualGrading(question)) return null;
  if (answer === undefined || answer === "") return 0;
  const points = question.points;
  switch (question.type) {
    case "SINGLE_CHOICE":
    case "TRUE_FALSE":
      return answer === numbers(question.correct)[0] ? points : 0;
    case "MULTIPLE_CHOICE": {
      // Crédito parcial: cada acierto suma y cada marca incorrecta resta, nunca bajo cero.
      const correct = new Set(numbers(question.correct));
      const chosen = new Set(Array.isArray(answer) ? answer : [answer as number]);
      if (correct.size === 0) return 0;
      let hits = 0;
      let misses = 0;
      for (const option of chosen) {
        if (correct.has(option)) hits += 1;
        else misses += 1;
      }
      return round2(Math.max(0, (hits - misses) / correct.size) * points);
    }
    case "SHORT_ANSWER": {
      const given = normalizeText(String(answer));
      return strings(question.correct).some((accepted) => normalizeText(accepted) === given) ? points : 0;
    }
    default:
      return 0;
  }
}

export function scoreAnswers(questions: Question[], answers: Answers) {
  const scores: Scores = {};
  let pendingManual = false;
  for (const question of questions) {
    const score = scoreQuestion(question, answers[question.id]);
    if (score === null) pendingManual = true;
    else scores[question.id] = score;
  }
  return { scores, pendingManual };
}

export function totalPoints(questions: Pick<Question, "points">[]) {
  return round2(questions.reduce((sum, question) => sum + question.points, 0));
}

export function sumScores(scores: Scores) {
  return round2(Object.values(scores).reduce((sum, value) => sum + value, 0));
}

/** Lee las respuestas de un formulario `q-<id>`; ignora cualquier campo desconocido. */
export function answersFromForm(questions: Pick<Question, "id" | "type" | "options">[], formData: FormData): Answers {
  const answers: Answers = {};
  for (const question of questions) {
    const key = `q-${question.id}`;
    const max = optionsOf(question).length;
    const asIndex = (value: FormDataEntryValue | null) => {
      const index = Number(value);
      return value !== null && value !== "" && Number.isInteger(index) && index >= 0 && index < max ? index : undefined;
    };
    if (question.type === "MULTIPLE_CHOICE") {
      const chosen = formData.getAll(key).map(asIndex).filter((value): value is number => value !== undefined);
      if (chosen.length > 0) answers[question.id] = [...new Set(chosen)].sort();
    } else if (question.type === "SINGLE_CHOICE" || question.type === "TRUE_FALSE") {
      const index = asIndex(formData.get(key));
      if (index !== undefined) answers[question.id] = index;
    } else {
      const text = String(formData.get(key) ?? "").trim().slice(0, question.type === "ESSAY" ? 20000 : 500);
      if (text) answers[question.id] = text;
    }
  }
  return answers;
}

/** Orden estable por intento: recargar la página no reordena las preguntas. */
export function seededOrder<T extends { id: string }>(items: T[], seed: string) {
  const hash = (value: string) => {
    let h = 2166136261;
    for (const char of value) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  return [...items].sort((a, b) => hash(seed + a.id) - hash(seed + b.id));
}

/** Lo único de una pregunta que viaja al navegador mientras se responde. */
export function publicQuestion(question: Question) {
  return {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    points: question.points,
    options: optionsOf(question),
  };
}

export function deadlineFor(startedAt: Date, timeLimitMinutes: number | null | undefined) {
  return timeLimitMinutes ? new Date(startedAt.getTime() + timeLimitMinutes * 60_000) : null;
}

/** Margen por latencia: un envío que llega segundos después del límite no se castiga. */
export const DEADLINE_GRACE_MS = 60_000;
