import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { masks, maskSrc, maskStates, newlyEarned, type MaskValues } from "./kairu-masks";

const zero: MaskValues = { streakDays: 0, lessons: 0, courses: 0, assessments: 0, posts: 0, comments: 0, likes: 0, level: 1 };

describe("máscaras Kairu", () => {
  it("define 8 máscaras con logros distintos e imagen existente", () => {
    expect(new Set(masks.map((mask) => mask.key)).size).toBe(8);
    expect(new Set(masks.map((mask) => mask.metric)).size).toBe(8);
    for (const mask of masks) expect(existsSync(join(process.cwd(), "public", maskSrc(mask.key)))).toBe(true);
  });

  it("parte todo bloqueado y muestra el avance", () => {
    const states = maskStates({ ...zero, lessons: 3 }, new Set());
    expect(states.every((state) => !state.unlocked)).toBe(true);
    expect(states.find((state) => state.key === "helecho")).toMatchObject({ value: 3, percent: 30 });
  });

  it("se desbloquea justo al llegar a la meta", () => {
    expect(newlyEarned({ ...zero, lessons: 9 }, new Set())).toEqual([]);
    expect(newlyEarned({ ...zero, lessons: 10 }, new Set()).map((mask) => mask.key)).toEqual(["helecho"]);
    expect(newlyEarned({ ...zero, lessons: 10 }, new Set(["helecho"]))).toEqual([]);
  });

  it("no se pierde aunque la métrica baje", () => {
    const state = maskStates(zero, new Set(["ave"])).find((mask) => mask.key === "ave");
    expect(state).toMatchObject({ unlocked: true, value: 1, percent: 100 });
  });
});
