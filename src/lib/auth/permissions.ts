export const communityRoles = [
  "OWNER",
  "ADMIN",
  "COMMUNITY_MANAGER",
  "AGENT",
  "MODERATOR",
  "INSTRUCTOR",
  "MEMBER",
] as const;

export type CommunityRole = (typeof communityRoles)[number];

export const permissions = [
  "community.read",
  "community.update",
  "community.delete",
  "community.transfer",
  "billing.read",
  "billing.manage",
  "payouts.manage",
  "members.read",
  "members.invite",
  "members.manage_roles",
  "members.suspend",
  "content.read",
  "content.publish",
  "content.manage_courses",
  "moderation.manage",
  "support.manage",
  "analytics.read",
  "audit.read",
] as const;

export type Permission = (typeof permissions)[number];

const rolePermissions: Record<CommunityRole, readonly Permission[]> = {
  OWNER: permissions,
  ADMIN: [
    "community.read",
    "community.update",
    "billing.read",
    "members.read",
    "members.invite",
    "members.manage_roles",
    "members.suspend",
    "content.read",
    "content.publish",
    "content.manage_courses",
    "moderation.manage",
    "support.manage",
    "analytics.read",
    "audit.read",
  ],
  COMMUNITY_MANAGER: [
    "community.read",
    "community.update",
    "members.read",
    "members.invite",
    "content.read",
    "content.publish",
    "content.manage_courses",
    "moderation.manage",
    "support.manage",
    "analytics.read",
  ],
  AGENT: [
    "community.read",
    "members.read",
    "content.read",
    "support.manage",
  ],
  MODERATOR: [
    "community.read",
    "members.read",
    "content.read",
    "moderation.manage",
  ],
  INSTRUCTOR: [
    "community.read",
    "members.read",
    "content.read",
    "content.publish",
    "content.manage_courses",
    "analytics.read",
  ],
  MEMBER: ["community.read", "content.read"],
};

export function can(role: CommunityRole, permission: Permission) {
  return rolePermissions[role].includes(permission);
}

export function assertPermission(
  role: CommunityRole,
  permission: Permission,
) {
  if (!can(role, permission)) {
    throw new Error(`Role ${role} cannot perform ${permission}`);
  }
}

export function assertTenant(
  requestedCommunityId: string,
  activeCommunityId: string,
) {
  if (requestedCommunityId !== activeCommunityId) {
    throw new Error("Cross-tenant access denied");
  }
}

export function permissionsFor(role: CommunityRole) {
  return rolePermissions[role];
}
