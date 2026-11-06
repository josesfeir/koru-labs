import { describe, expect, it } from "vitest";

import { courseAccess, isSubscriptionActive, progressPercent } from "./access";
import { videoEmbedUrl } from "./video";

const member = { role: "MEMBER" as const, level: 2, activePlanIds: ["plan-a"] };

describe("courseAccess", () => {
  it("opens free courses", () => {
    expect(courseAccess({ access: "OPEN", requiredLevel: null, planId: null }, member).allowed).toBe(true);
  });

  it("gates by level", () => {
    const course = { access: "LEVEL" as const, requiredLevel: 3, planId: null };
    expect(courseAccess(course, member)).toEqual({ allowed: false, reason: "level", requiredLevel: 3 });
    expect(courseAccess(course, { ...member, level: 3 }).allowed).toBe(true);
  });

  it("gates by plan", () => {
    expect(courseAccess({ access: "PLAN", requiredLevel: null, planId: "plan-a" }, member).allowed).toBe(true);
    expect(courseAccess({ access: "PLAN", requiredLevel: null, planId: "plan-b" }, member).allowed).toBe(false);
    expect(courseAccess({ access: "PLAN", requiredLevel: null, planId: null }, member).allowed).toBe(false);
  });

  it("lets staff preview everything", () => {
    const course = { access: "PLAN" as const, requiredLevel: null, planId: "plan-z" };
    expect(courseAccess(course, { ...member, role: "INSTRUCTOR" }).allowed).toBe(true);
  });
});

describe("subscriptions", () => {
  const now = new Date("2026-11-06");
  it("requires ACTIVE and an unexpired period", () => {
    expect(isSubscriptionActive({ status: "ACTIVE", currentPeriodEnd: null }, now)).toBe(true);
    expect(isSubscriptionActive({ status: "ACTIVE", currentPeriodEnd: new Date("2026-11-01") }, now)).toBe(false);
    expect(isSubscriptionActive({ status: "PENDING", currentPeriodEnd: null }, now)).toBe(false);
  });
});

describe("progressPercent", () => {
  it("handles empty courses and clamps", () => {
    expect(progressPercent(0, 0)).toBe(0);
    expect(progressPercent(1, 3)).toBe(33);
    expect(progressPercent(4, 3)).toBe(100);
  });
});

describe("videoEmbedUrl", () => {
  it("embeds YouTube and Vimeo only", () => {
    expect(videoEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbedUrl("https://vimeo.com/123456")).toBe("https://player.vimeo.com/video/123456");
  });

  it("rejects unknown hosts and schemes", () => {
    expect(videoEmbedUrl("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(videoEmbedUrl("javascript:alert(1)")).toBeNull();
    expect(videoEmbedUrl("http://youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });
});
