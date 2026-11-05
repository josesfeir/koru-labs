import { describe, expect, it } from "vitest";

import { assertPermission, assertTenant, can } from "./permissions";

describe("community permissions", () => {
  it("allows owners to manage billing and transfer ownership", () => {
    expect(can("OWNER", "billing.manage")).toBe(true);
    expect(can("OWNER", "community.transfer")).toBe(true);
  });

  it("keeps agents out of role and financial administration", () => {
    expect(can("AGENT", "support.manage")).toBe(true);
    expect(can("AGENT", "members.manage_roles")).toBe(false);
    expect(can("AGENT", "billing.manage")).toBe(false);
  });

  it("rejects invalid privileged operations", () => {
    expect(() => assertPermission("MODERATOR", "payouts.manage")).toThrow();
  });

  it("rejects cross-tenant access", () => {
    expect(() => assertTenant("community-a", "community-b")).toThrow(
      "Cross-tenant access denied",
    );
  });
});
