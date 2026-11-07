import { randomBytes } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { canEncrypt, decryptSecret, encryptSecret } from "../crypto";
import { buildServerEvent, communitySlugFromPath, hashForMeta, isValidPixelId } from "./events";

describe("Meta events", () => {
  it("hashes personal data after normalizing it", () => {
    expect(hashForMeta("  Ana@Example.COM ")).toBe(hashForMeta("ana@example.com"));
    expect(hashForMeta("ana@example.com")).toMatch(/^[a-f0-9]{64}$/);
  });

  it("never sends a raw email or user id", () => {
    const event = buildServerEvent({
      name: "Lead",
      eventId: "evt-1",
      sourceUrl: "https://koruhub.test/community/demo/about",
      user: { id: "user_1", email: "ana@example.com" },
      ip: "203.0.113.5",
      userAgent: "Vitest",
      fbp: "fb.1.1.1",
      time: 1_700_000_000,
    });
    const serialized = JSON.stringify(event);
    expect(serialized).not.toContain("ana@example.com");
    expect(serialized).not.toContain("user_1");
    expect(event).toMatchObject({
      event_name: "Lead",
      event_id: "evt-1",
      event_time: 1_700_000_000,
      action_source: "website",
      user_data: { client_ip_address: "203.0.113.5", fbp: "fb.1.1.1" },
    });
    expect(event).not.toHaveProperty("custom_data");
  });

  it("keeps only the custom data that has a value", () => {
    const event = buildServerEvent({
      name: "InitiateCheckout",
      eventId: "evt-2",
      sourceUrl: "https://koruhub.test",
      data: { value: 15000, currency: "CLP", content_name: "" },
    });
    expect(event.custom_data).toEqual({ value: 15000, currency: "CLP" });
  });

  it("accepts only numeric pixel ids", () => {
    expect(isValidPixelId("123456789012345")).toBe(true);
    expect(isValidPixelId("12345")).toBe(false);
    expect(isValidPixelId("123abc456")).toBe(false);
    expect(isValidPixelId("<script>")).toBe(false);
  });

  it("finds the community a registration came from", () => {
    expect(communitySlugFromPath("/community/circulo-de-diseno/about")).toBe("circulo-de-diseno");
    expect(communitySlugFromPath("/community/demo")).toBe("demo");
    expect(communitySlugFromPath("/dashboard")).toBeNull();
    expect(communitySlugFromPath(null)).toBeNull();
  });
});

describe("secret encryption", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("round-trips and rejects tampering or a different key", () => {
    vi.stubEnv("ENCRYPTION_KEY", randomBytes(32).toString("base64"));
    const sealed = encryptSecret("EAAB-secret-token");
    expect(sealed).not.toContain("EAAB-secret-token");
    expect(decryptSecret(sealed)).toBe("EAAB-secret-token");

    const parts = sealed.split(":");
    parts[3] = Buffer.from("otro valor").toString("base64url");
    expect(decryptSecret(parts.join(":"))).toBeNull();

    vi.stubEnv("ENCRYPTION_KEY", randomBytes(32).toString("base64"));
    expect(decryptSecret(sealed)).toBeNull();
  });

  it("refuses to encrypt without a valid 32-byte key", () => {
    vi.stubEnv("ENCRYPTION_KEY", "");
    expect(canEncrypt()).toBe(false);
    expect(() => encryptSecret("x")).toThrow();
    vi.stubEnv("ENCRYPTION_KEY", Buffer.from("corta").toString("base64"));
    expect(canEncrypt()).toBe(false);
  });
});
