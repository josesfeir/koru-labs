import { describe, expect, it } from "vitest";

import {
  answersFromForm,
  normalizeText,
  publicQuestion,
  scoreAnswers,
  scoreQuestion,
  seededOrder,
  type Question,
} from "./assessment";

const q = (overrides: Partial<Question>): Question => ({
  id: "q1",
  type: "SINGLE_CHOICE",
  prompt: "¿?",
  options: ["a", "b", "c", "d"],
  correct: [1],
  points: 2,
  ...overrides,
});

describe("scoreQuestion", () => {
  it("scores single choice and true/false", () => {
    expect(scoreQuestion(q({}), 1)).toBe(2);
    expect(scoreQuestion(q({}), 0)).toBe(0);
    expect(scoreQuestion(q({ type: "TRUE_FALSE", correct: [0] }), 0)).toBe(2);
  });

  it("gives partial credit on multiple choice and penalizes wrong marks", () => {
    const question = q({ type: "MULTIPLE_CHOICE", correct: [0, 2], points: 4 });
    expect(scoreQuestion(question, [0, 2])).toBe(4);
    expect(scoreQuestion(question, [0])).toBe(2);
    expect(scoreQuestion(question, [0, 1])).toBe(0);
    expect(scoreQuestion(question, [0, 1, 2, 3])).toBe(0);
  });

  it("accepts short answers without accents or case", () => {
    const question = q({ type: "SHORT_ANSWER", correct: ["Revolución Francesa", "1789"] });
    expect(scoreQuestion(question, "  revolucion   francesa ")).toBe(2);
    expect(scoreQuestion(question, "1789")).toBe(2);
    expect(scoreQuestion(question, "Revolución rusa")).toBe(0);
  });

  it("leaves essays for manual grading and scores blanks as zero", () => {
    expect(scoreQuestion(q({ type: "ESSAY" }), "texto")).toBeNull();
    expect(scoreQuestion(q({}), undefined)).toBe(0);
  });
});

describe("scoreAnswers", () => {
  it("flags attempts that still need a person", () => {
    const result = scoreAnswers([q({}), q({ id: "q2", type: "ESSAY" })], { q1: 1, q2: "..." });
    expect(result.scores).toEqual({ q1: 2 });
    expect(result.pendingManual).toBe(true);
  });
});

describe("answersFromForm", () => {
  it("keeps only valid answers for known questions", () => {
    const form = new FormData();
    form.append("q-a", "2");
    form.append("q-b", "0");
    form.append("q-b", "3");
    form.append("q-b", "9");
    form.append("q-c", "  Lima ");
    form.append("q-d", "7");
    form.append("q-evil", "1");
    const answers = answersFromForm(
      [
        q({ id: "a" }),
        q({ id: "b", type: "MULTIPLE_CHOICE" }),
        q({ id: "c", type: "SHORT_ANSWER" }),
        q({ id: "d", type: "TRUE_FALSE" }),
      ],
      form,
    );
    expect(answers).toEqual({ a: 2, b: [0, 3], c: "Lima" });
  });
});

describe("question safety", () => {
  it("never exposes the correct answers", () => {
    expect(publicQuestion(q({ explanation: "porque sí" }))).not.toHaveProperty("correct");
    expect(publicQuestion(q({ explanation: "porque sí" }))).not.toHaveProperty("explanation");
  });

  it("normalizes text consistently", () => {
    expect(normalizeText("ÁRBOL  Ñandú")).toBe("arbol nandu");
  });

  it("shuffles deterministically per seed", () => {
    const items = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
    expect(seededOrder(items, "s1")).toEqual(seededOrder(items, "s1"));
    expect(seededOrder(items, "s1").map((item) => item.id).sort()).toEqual(["a", "b", "c", "d", "e"]);
  });
});
