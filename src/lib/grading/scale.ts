/**
 * Escalas de calificación. Funciones puras: las usan las acciones, las páginas y los tests.
 *
 * Una escala NUMERIC convierte el porcentaje logrado en nota con dos tramos lineales que
 * se unen en el punto de aprobación (passPercent → passGrade). Con passPercent = 60 y una
 * escala 1,0–7,0 es la "exigencia del 60 %" chilena; si passPercent coincide con la
 * posición proporcional de passGrade, la conversión es una recta (0–10, 0–20, 0–100).
 */

export type ScaleKind = "NUMERIC" | "LETTER";

export type LetterBand = { label: string; minPercent: number; passing: boolean };

export type Scale = {
  name: string;
  kind: ScaleKind;
  minGrade: number;
  maxGrade: number;
  passGrade: number;
  passPercent: number;
  decimals: number;
  bands: LetterBand[];
};

export type GradeResult = { grade: number | null; label: string; passed: boolean };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Redondeo "de colegio": 4,45 sube a 4,5. El épsilon evita 4,4499999 por coma flotante. */
export function roundGrade(value: number, decimals: number) {
  const factor = 10 ** decimals;
  return Math.round(value * factor + 1e-9) / factor;
}

export function formatGrade(value: number, decimals: number, locale = "es-CL") {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
}

export function sortedBands(bands: LetterBand[]) {
  return [...bands].sort((a, b) => b.minPercent - a.minPercent);
}

export function gradeFromPercent(scale: Scale, rawPercent: number, locale?: string): GradeResult {
  const percent = clamp(rawPercent, 0, 100);
  if (scale.kind === "LETTER") {
    const bands = sortedBands(scale.bands);
    const band = bands.find((item) => percent >= item.minPercent) ?? bands[bands.length - 1];
    return { grade: null, label: band?.label ?? "—", passed: band?.passing ?? false };
  }
  const p = percent / 100;
  const e = clamp(scale.passPercent, 0, 100) / 100;
  let grade: number;
  if (e <= 0) grade = scale.passGrade + (scale.maxGrade - scale.passGrade) * p;
  else if (p < e) grade = scale.minGrade + ((scale.passGrade - scale.minGrade) * p) / e;
  else if (e >= 1) grade = scale.maxGrade;
  else grade = scale.passGrade + ((scale.maxGrade - scale.passGrade) * (p - e)) / (1 - e);
  grade = roundGrade(clamp(grade, scale.minGrade, scale.maxGrade), scale.decimals);
  return { grade, label: formatGrade(grade, scale.decimals, locale), passed: grade >= scale.passGrade };
}

/** Nota final de un curso a partir de las evaluaciones ya calificadas. */
export function finalGrade(
  scale: Scale,
  items: { weight: number; percent: number; grade: number | null }[],
  locale?: string,
): (GradeResult & { percent: number }) | null {
  if (items.length === 0) return null;
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  // Sin ponderaciones definidas, todas pesan lo mismo.
  const weightOf = (item: { weight: number }) => (totalWeight > 0 ? item.weight / totalWeight : 1 / items.length);
  const percent = items.reduce((sum, item) => sum + item.percent * weightOf(item), 0);
  if (scale.kind === "LETTER") return { ...gradeFromPercent(scale, percent, locale), percent };
  // En escalas numéricas se promedian notas, no porcentajes: con exigencia no es lo mismo.
  const average = items.reduce((sum, item) => {
    const grade = item.grade ?? gradeFromPercent(scale, item.percent).grade!;
    return sum + grade * weightOf(item);
  }, 0);
  const grade = roundGrade(average, scale.decimals);
  return { grade, label: formatGrade(grade, scale.decimals, locale), passed: grade >= scale.passGrade, percent };
}

/** Lo que una escala necesita para ser coherente. Devuelve el primer problema o null. */
export function scaleProblem(scale: Scale): string | null {
  if (scale.kind === "LETTER") {
    if (scale.bands.length < 2) return "Define al menos dos tramos.";
    if (scale.bands.some((band) => !band.label.trim())) return "Cada tramo necesita un nombre.";
    if (new Set(scale.bands.map((band) => band.minPercent)).size !== scale.bands.length) {
      return "Dos tramos no pueden empezar en el mismo porcentaje.";
    }
    if (!scale.bands.some((band) => band.minPercent === 0)) return "Un tramo debe empezar en 0 %.";
    if (!scale.bands.some((band) => band.passing)) return "Marca al menos un tramo como aprobado.";
    return null;
  }
  if (!(scale.maxGrade > scale.minGrade)) return "La nota máxima debe ser mayor que la mínima.";
  if (scale.passGrade < scale.minGrade || scale.passGrade > scale.maxGrade) {
    return "La nota de aprobación debe estar entre la mínima y la máxima.";
  }
  if (scale.passPercent < 0 || scale.passPercent > 100) return "La exigencia va de 0 a 100 %.";
  if (scale.decimals < 0 || scale.decimals > 2) return "Usa entre 0 y 2 decimales.";
  return null;
}

const numeric = (
  name: string,
  minGrade: number,
  maxGrade: number,
  passGrade: number,
  passPercent: number,
  decimals: number,
): Scale => ({ name, kind: "NUMERIC", minGrade, maxGrade, passGrade, passPercent, decimals, bands: [] });

export const scalePresets = {
  CL: numeric("Chile 1,0–7,0 (exigencia 60 %)", 1, 7, 4, 60, 1),
  AR: numeric("Argentina 1–10 (aprueba con 6)", 1, 10, 6, 60, 1),
  MX: numeric("México 0–10 (aprueba con 6)", 0, 10, 6, 60, 1),
  CO: numeric("Colombia 0,0–5,0 (aprueba con 3,0)", 0, 5, 3, 60, 1),
  PE: numeric("Perú 0–20 (aprueba con 11)", 0, 20, 11, 55, 0),
  UY: numeric("Uruguay 1–12 (aprueba con 6)", 1, 12, 6, 50, 0),
  BR: numeric("Brasil 0–10 (aprueba con 6)", 0, 10, 6, 60, 1),
  ES: numeric("España 0–10 (aprueba con 5)", 0, 10, 5, 50, 1),
  PERCENT: numeric("Porcentaje 0–100 (aprueba con 60)", 0, 100, 60, 60, 0),
  LETTERS: {
    name: "Letras A–F",
    kind: "LETTER",
    minGrade: 0,
    maxGrade: 100,
    passGrade: 60,
    passPercent: 60,
    decimals: 0,
    bands: [
      { label: "A", minPercent: 90, passing: true },
      { label: "B", minPercent: 80, passing: true },
      { label: "C", minPercent: 70, passing: true },
      { label: "D", minPercent: 60, passing: true },
      { label: "F", minPercent: 0, passing: false },
    ],
  },
  CONCEPTS: {
    name: "Conceptos (Logrado / No logrado)",
    kind: "LETTER",
    minGrade: 0,
    maxGrade: 100,
    passGrade: 60,
    passPercent: 60,
    decimals: 0,
    bands: [
      { label: "Logrado", minPercent: 80, passing: true },
      { label: "Medianamente logrado", minPercent: 60, passing: true },
      { label: "Por lograr", minPercent: 40, passing: false },
      { label: "No logrado", minPercent: 0, passing: false },
    ],
  },
} satisfies Record<string, Scale>;

export type ScalePreset = keyof typeof scalePresets;

export const presetKeys = Object.keys(scalePresets) as ScalePreset[];

/** Escala que se usa mientras la comunidad no define la suya. */
export function presetForCountry(countryCode: string): Scale {
  return (scalePresets as Record<string, Scale>)[countryCode.toUpperCase()] ?? scalePresets.PERCENT;
}

export function toScale(row: {
  name: string;
  kind: ScaleKind;
  minGrade: number;
  maxGrade: number;
  passGrade: number;
  passPercent: number;
  decimals: number;
  bands: unknown;
}): Scale {
  const bands = Array.isArray(row.bands)
    ? (row.bands as LetterBand[]).filter((band) => typeof band?.label === "string")
    : [];
  return { ...row, bands };
}

/** Texto corto para listas: "1,0 a 7,0 · aprueba 4,0 con 60 %". */
export function describeScale(scale: Scale, locale?: string) {
  if (scale.kind === "LETTER") {
    return sortedBands(scale.bands).map((band) => `${band.label} ≥ ${band.minPercent} %`).join(" · ");
  }
  const f = (value: number) => formatGrade(value, scale.decimals, locale);
  return `${f(scale.minGrade)} a ${f(scale.maxGrade)} · aprueba ${f(scale.passGrade)} con ${scale.passPercent} %`;
}
