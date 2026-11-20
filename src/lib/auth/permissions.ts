export const communityRoles = [
  "OWNER",
  "ADMIN",
  "COMMUNITY_MANAGER",
  "AGENT",
  "MODERATOR",
  "INSTRUCTOR",
  "TEACHING_ASSISTANT",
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
  "events.manage",
  "gamification.manage",
  "moderation.manage",
  "support.manage",
  "analytics.read",
  "audit.read",
  "whitelabel.manage",
  "api.manage",
  "marketing.manage",
  "grades.manage",
  "grades.grade",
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
    "events.manage",
    "gamification.manage",
    "moderation.manage",
    "support.manage",
    "analytics.read",
    "audit.read",
    "marketing.manage",
    "grades.manage",
    "grades.grade",
  ],
  COMMUNITY_MANAGER: [
    "community.read",
    "community.update",
    "members.read",
    "members.invite",
    "content.read",
    "content.publish",
    "content.manage_courses",
    "events.manage",
    "moderation.manage",
    "support.manage",
    "analytics.read",
  ],
  AGENT: ["community.read", "members.read", "content.read", "support.manage"],
  MODERATOR: [
    "community.read",
    "members.read",
    "members.suspend",
    "content.read",
    "moderation.manage",
  ],
  INSTRUCTOR: [
    "community.read",
    "members.read",
    "content.read",
    "content.publish",
    "content.manage_courses",
    "events.manage",
    "analytics.read",
    "grades.manage",
    "grades.grade",
  ],
  // Corrige y revisa notas, pero no crea evaluaciones ni toca la escala.
  TEACHING_ASSISTANT: ["community.read", "members.read", "content.read", "grades.grade"],
  MEMBER: ["community.read", "content.read"],
};

/** Mayor número, mayor autoridad. Los roles operativos sin jerarquía comparten nivel. */
const roleRank: Record<CommunityRole, number> = {
  OWNER: 100,
  ADMIN: 80,
  COMMUNITY_MANAGER: 60,
  AGENT: 40,
  MODERATOR: 40,
  INSTRUCTOR: 40,
  TEACHING_ASSISTANT: 30,
  MEMBER: 0,
};

export function can(role: CommunityRole, permission: Permission) {
  return rolePermissions[role].includes(permission);
}

export function assertPermission(role: CommunityRole, permission: Permission) {
  if (!can(role, permission)) {
    throw new Error(`Role ${role} cannot perform ${permission}`);
  }
}

export function assertTenant(requestedCommunityId: string, activeCommunityId: string) {
  if (requestedCommunityId !== activeCommunityId) {
    throw new Error("Cross-tenant access denied");
  }
}

export function permissionsFor(role: CommunityRole) {
  return rolePermissions[role];
}

export function isStaff(role: CommunityRole) {
  return role !== "MEMBER";
}

/** Solo se actúa sobre personas de autoridad estrictamente menor. */
export function outranks(actor: CommunityRole, target: CommunityRole) {
  return roleRank[actor] > roleRank[target];
}

/** Nadie concede un rol igual o superior al propio. OWNER solo cambia por transferencia. */
export function canAssignRole(actor: CommunityRole, role: CommunityRole) {
  return role !== "OWNER" && outranks(actor, role);
}

export function assignableRoles(actor: CommunityRole) {
  return communityRoles.filter((role) => canAssignRole(actor, role));
}

/**
 * Tres perfiles de cara al usuario: Jefe Tribal (Platform owner, rol de plataforma), Community owner
 * (OWNER) y Estudiante (MEMBER). El resto son los agentes que el dueño suma a su equipo.
 */
export const roleLabels: Record<CommunityRole, string> = {
  OWNER: "Community owner",
  ADMIN: "Administrador",
  COMMUNITY_MANAGER: "Community manager",
  AGENT: "Soporte",
  MODERATOR: "Moderador",
  INSTRUCTOR: "Docente",
  TEACHING_ASSISTANT: "Ayudante",
  MEMBER: "Estudiante",
};

export const roleDescriptions: Record<CommunityRole, string> = {
  OWNER: "Control total, incluidos pagos y transferencia.",
  ADMIN: "Gestiona todo salvo pagos, borrado y transferencia.",
  COMMUNITY_MANAGER: "Contenido, eventos, moderación y miembros.",
  AGENT: "Atiende soporte y consultas de estudiantes.",
  MODERATOR: "Modera el muro y puede suspender cuentas.",
  INSTRUCTOR: "Crea cursos y evaluaciones, y califica.",
  TEACHING_ASSISTANT: "Corrige entregas y revisa el libro de notas.",
  MEMBER: "Aprende, participa y rinde evaluaciones.",
};
