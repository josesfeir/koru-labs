import { describe, expect, it } from "vitest";

import {
  assertPermission,
  assertTenant,
  assignableRoles,
  can,
  canAssignRole,
  communityRoles,
  isStaff,
  outranks,
  permissions,
} from "./permissions";

describe("community permissions", () => {
  it("allows owners to do everything", () => {
    for (const permission of permissions) expect(can("OWNER", permission)).toBe(true);
  });

  it("keeps agents out of role and financial administration", () => {
    expect(can("AGENT", "support.manage")).toBe(true);
    expect(can("AGENT", "members.manage_roles")).toBe(false);
    expect(can("AGENT", "billing.manage")).toBe(false);
  });

  it("keeps money movement with the owner", () => {
    for (const role of communityRoles.filter((r) => r !== "OWNER")) {
      expect(can(role, "billing.manage")).toBe(false);
      expect(can(role, "payouts.manage")).toBe(false);
      expect(can(role, "community.transfer")).toBe(false);
    }
  });

  it("gives plain members no operational access", () => {
    expect(isStaff("MEMBER")).toBe(false);
    expect(can("MEMBER", "members.read")).toBe(false);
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

describe("role hierarchy", () => {
  it("never lets an admin create an owner or a peer", () => {
    expect(canAssignRole("ADMIN", "OWNER")).toBe(false);
    expect(canAssignRole("ADMIN", "ADMIN")).toBe(false);
    expect(canAssignRole("ADMIN", "MODERATOR")).toBe(true);
  });

  it("does not let even the owner assign OWNER directly", () => {
    expect(canAssignRole("OWNER", "OWNER")).toBe(false);
    expect(assignableRoles("OWNER")).not.toContain("OWNER");
  });

  it("protects the owner and peers from moderation", () => {
    expect(outranks("ADMIN", "OWNER")).toBe(false);
    expect(outranks("ADMIN", "ADMIN")).toBe(false);
    expect(outranks("MODERATOR", "INSTRUCTOR")).toBe(false);
    expect(outranks("MODERATOR", "MEMBER")).toBe(true);
  });
});
