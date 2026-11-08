import { describe, expect, it } from "vitest";

import { finalGrade, gradeFromPercent, presetForCountry, roundGrade, scalePresets, scaleProblem } from "./scale";

describe("gradeFromPercent", () => {
  const chile = scalePresets.CL;

  it("applies the Chilean 60% requirement", () => {
    expect(gradeFromPercent(chile, 0).grade).toBe(1);
    expect(gradeFromPercent(chile, 60).grade).toBe(4);
    expect(gradeFromPercent(chile, 100).grade).toBe(7);
    expect(gradeFromPercent(chile, 30).grade).toBe(2.5);
    expect(gradeFromPercent(chile, 80).grade).toBe(5.5);
  });

  it("passes exactly at the passing grade", () => {
    expect(gradeFromPercent(chile, 58).passed).toBe(false);
    // 59 % da 3,95, que se redondea a 4,0 y aprueba, como en Chile.
    expect(gradeFromPercent(chile, 59).grade).toBe(4);
    expect(gradeFromPercent(chile, 60).passed).toBe(true);
  });

  it("is linear when the requirement matches the passing position", () => {
    expect(gradeFromPercent(scalePresets.ES, 73).grade).toBe(7.3);
    expect(gradeFromPercent(scalePresets.PE, 55).grade).toBe(11);
    expect(gradeFromPercent(scalePresets.PERCENT, 42).grade).toBe(42);
  });

  it("clamps out-of-range percentages", () => {
    expect(gradeFromPercent(chile, 140).grade).toBe(7);
    expect(gradeFromPercent(chile, -5).grade).toBe(1);
  });

  it("maps letter bands", () => {
    expect(gradeFromPercent(scalePresets.LETTERS, 91)).toMatchObject({ label: "A", passed: true });
    expect(gradeFromPercent(scalePresets.LETTERS, 59.9)).toMatchObject({ label: "F", passed: false });
    expect(gradeFromPercent(scalePresets.CONCEPTS, 65)).toMatchObject({ label: "Medianamente logrado", passed: true });
  });

  it("formats with the scale decimals", () => {
    expect(gradeFromPercent(chile, 60).label).toBe("4,0");
  });
});

describe("roundGrade", () => {
  it("rounds half up despite floating point", () => {
    expect(roundGrade(4.45, 1)).toBe(4.5);
    expect(roundGrade(3.949999999, 1)).toBe(3.9);
  });
});

describe("finalGrade", () => {
  it("averages grades with weights on numeric scales", () => {
    const result = finalGrade(scalePresets.CL, [
      { weight: 30, percent: 100, grade: 7 },
      { weight: 70, percent: 60, grade: 4 },
    ]);
    expect(result?.grade).toBe(4.9);
    expect(result?.passed).toBe(true);
  });

  it("weighs everything equally when no weights are set", () => {
    expect(finalGrade(scalePresets.CL, [
      { weight: 0, percent: 100, grade: 7 },
      { weight: 0, percent: 0, grade: 1 },
    ])?.grade).toBe(4);
  });

  it("averages percentages on letter scales", () => {
    expect(finalGrade(scalePresets.LETTERS, [
      { weight: 1, percent: 95, grade: null },
      { weight: 1, percent: 75, grade: null },
    ])?.label).toBe("B");
  });

  it("returns null without graded work", () => {
    expect(finalGrade(scalePresets.CL, [])).toBeNull();
  });
});

describe("scale validation", () => {
  it("accepts every preset", () => {
    for (const preset of Object.values(scalePresets)) expect(scaleProblem(preset)).toBeNull();
  });

  it("rejects incoherent scales", () => {
    expect(scaleProblem({ ...scalePresets.CL, maxGrade: 1 })).not.toBeNull();
    expect(scaleProblem({ ...scalePresets.CL, passGrade: 9 })).not.toBeNull();
    expect(scaleProblem({ ...scalePresets.LETTERS, bands: [{ label: "A", minPercent: 50, passing: true }] })).not.toBeNull();
  });

  it("falls back to percentages for unknown countries", () => {
    expect(presetForCountry("cl").name).toContain("Chile");
    expect(presetForCountry("ZZ").name).toContain("Porcentaje");
  });
});

describe("csv export", async () => {
  const { csvCell, csvRow } = await import("./csv");
  it("neutralizes spreadsheet formulas and quotes", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("-5")).toBe("\"'-5\"");
    expect(csvRow(["Ana", "6,5"])).toBe("\"Ana\";\"6,5\"");
  });
});
