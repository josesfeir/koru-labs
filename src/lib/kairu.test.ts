import { describe, expect, it } from "vitest";

import { badgeIconArt, kairuEnabled, levelIcon, stageForLevel } from "./kairu";

describe("Kairu", () => {
  it("se apaga solo con una marca blanca aprobada", () => {
    expect(kairuEnabled({ whiteLabel: null })).toBe(true);
    expect(kairuEnabled({ whiteLabel: { status: "PENDING" } })).toBe(true);
    expect(kairuEnabled({ whiteLabel: { status: "REJECTED" } })).toBe(true);
    expect(kairuEnabled({ whiteLabel: { status: "APPROVED" } })).toBe(false);
  });

  it("reparte los 9 niveles en las 4 etapas", () => {
    expect([1, 2].map((l) => stageForLevel(l).name)).toEqual(["Korana", "Korana"]);
    expect([3, 4].map((l) => stageForLevel(l).name)).toEqual(["Manuka", "Manuka"]);
    expect([5, 6].map((l) => stageForLevel(l).name)).toEqual(["Tahora", "Tahora"]);
    expect([7, 8, 9, 12].map((l) => stageForLevel(l).name)).toEqual(["Ranoka", "Ranoka", "Ranoka", "Ranoka"]);
  });

  it("solo ilustra los niveles 1 a 9", () => {
    expect(levelIcon(1)).toBe("/kairu/nivel-1.png");
    expect(levelIcon(9)).toBe("/kairu/nivel-9.png");
    expect(levelIcon(0)).toBeNull();
    expect(levelIcon(10)).toBeNull();
  });

  it("usa una insignia por defecto para iconos desconocidos", () => {
    expect(badgeIconArt("flame")).toBe("/kairu/insignia-constancia.png");
    expect(badgeIconArt("otro")).toBe("/kairu/insignia-primera-huella.png");
  });
});
