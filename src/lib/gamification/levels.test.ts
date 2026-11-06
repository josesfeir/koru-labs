import { describe, expect, it } from "vitest";

import {
  dayKey,
  defaultLevels,
  levelForXp,
  levelProgress,
  levelThresholdsAreValid,
  nextStreak,
} from "./levels";

describe("levels", () => {
  it("starts everyone at level 1 and lands exactly on thresholds", () => {
    expect(levelForXp(defaultLevels, 0).level).toBe(1);
    expect(levelForXp(defaultLevels, 29).level).toBe(1);
    expect(levelForXp(defaultLevels, 30).level).toBe(2);
  });

  it("reports progress toward the next level", () => {
    const progress = levelProgress(defaultLevels, 55);
    expect(progress.current.level).toBe(2);
    expect(progress.next?.level).toBe(3);
    expect(progress.percent).toBe(50);
    expect(progress.remaining).toBe(25);
  });

  it("caps at the last level", () => {
    const progress = levelProgress(defaultLevels, 999999);
    expect(progress.next).toBeNull();
    expect(progress.percent).toBe(100);
  });

  it("validates ascending thresholds that start at zero", () => {
    expect(levelThresholdsAreValid(defaultLevels)).toBe(true);
    expect(levelThresholdsAreValid([{ level: 1, name: "a", xpRequired: 5 }])).toBe(false);
    expect(
      levelThresholdsAreValid([
        { level: 1, name: "a", xpRequired: 0 },
        { level: 2, name: "b", xpRequired: 0 },
      ]),
    ).toBe(false);
  });
});

describe("streaks", () => {
  it("counts consecutive days and resets after a gap", () => {
    expect(nextStreak(null, "2026-11-06", 0)).toBe(1);
    expect(nextStreak("2026-11-05", "2026-11-06", 4)).toBe(5);
    expect(nextStreak("2026-11-06", "2026-11-06", 4)).toBe(4);
    expect(nextStreak("2026-11-03", "2026-11-06", 4)).toBe(1);
  });

  it("crosses month boundaries", () => {
    expect(nextStreak("2026-10-31", "2026-11-01", 2)).toBe(3);
  });

  it("uses the community time zone", () => {
    const utc = new Date("2026-11-06T02:00:00Z");
    expect(dayKey(utc, "America/Santiago")).toBe("2026-11-05");
    expect(dayKey(utc, "UTC")).toBe("2026-11-06");
  });
});
