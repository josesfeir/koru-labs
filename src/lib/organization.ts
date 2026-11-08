export const organizationTypes = [
  "CREATOR",
  "TRAINING_INSTITUTE",
  "UNIVERSITY",
  "COMPANY",
  "NON_PROFIT",
] as const;

export type OrganizationType = (typeof organizationTypes)[number];

export const organizationLabels: Record<OrganizationType, string> = {
  CREATOR: "Creador de contenido",
  TRAINING_INSTITUTE: "Instituto de capacitación",
  UNIVERSITY: "Universidad",
  COMPANY: "Empresa",
  NON_PROFIT: "Organización sin fines de lucro",
};

export function isInstitution(type: OrganizationType) {
  return type !== "CREATOR";
}

export const whiteLabelStatusLabels = {
  PENDING: "En revisión",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
  REVOKED: "Revocada",
} as const;

/** Tipos que se ofrecen a quien entra como institución. */
export const institutionTypes = organizationTypes.filter((type) => type !== "CREATOR");

/**
 * Las instituciones no venden acceso: sus estudiantes entran por invitación o aprobación.
 * Esta es la única regla que lo decide; páginas y acciones la consultan.
 */
export function paymentsEnabled(type: OrganizationType) {
  return !isInstitution(type);
}

export const accountTypeLabels = {
  STUDENT: "Estudiante",
  CREATOR: "Creador",
  INSTITUTION: "Institución",
} as const;
