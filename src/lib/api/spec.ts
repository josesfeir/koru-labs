import { API_RATE_LIMIT } from "./http-constants";

export type ApiParam = {
  name: string;
  in: "path" | "query";
  type: "string" | "integer";
  required?: boolean;
  description: string;
};

export type ApiBodyField = {
  name: string;
  type: "string" | "integer";
  required?: boolean;
  description: string;
};

export type ApiEndpoint = {
  id: string;
  method: "GET" | "POST";
  path: string;
  tag: string;
  summary: string;
  description: string;
  scope: "READ" | "WRITE";
  params?: ApiParam[];
  body?: ApiBodyField[];
  status: number;
  example: unknown;
};

const pageParams: ApiParam[] = [
  { name: "page", in: "query", type: "integer", description: "Página, desde 1." },
  { name: "limit", in: "query", type: "integer", description: "Resultados por página, de 1 a 100. Por defecto 25." },
];

const memberExample = {
  id: "cmw5abc",
  name: "Camila Torres",
  email: "camila@ejemplo.com",
  role: "INSTRUCTOR",
  status: "ACTIVE",
  xp: 340,
  level: 5,
  streakDays: 3,
  joinedAt: "2026-11-06T12:00:00.000Z",
};

/**
 * Fuente única de la API pública. De aquí salen el OpenAPI y la documentación;
 * un test comprueba que cada entrada tenga su ruta implementada.
 */
export const endpoints: ApiEndpoint[] = [
  {
    id: "get-community",
    method: "GET",
    path: "/community",
    tag: "Comunidad",
    summary: "Obtener la comunidad",
    description: "Devuelve la comunidad a la que pertenece la clave de API.",
    scope: "READ",
    status: 200,
    example: {
      data: {
        id: "cmw5com",
        name: "Instituto Andino",
        slug: "instituto-andino",
        tagline: "Capacitación técnica",
        organizationType: "TRAINING_INSTITUTE",
        verified: true,
        currency: "CLP",
        timezone: "America/Santiago",
        memberCount: 1280,
      },
    },
  },
  {
    id: "list-members",
    method: "GET",
    path: "/members",
    tag: "Miembros",
    summary: "Listar miembros",
    description: "Devuelve los miembros, del más reciente al más antiguo.",
    scope: "READ",
    params: [
      ...pageParams,
      { name: "status", in: "query", type: "string", description: "PENDING, ACTIVE, SUSPENDED o LEFT. Por defecto ACTIVE." },
    ],
    status: 200,
    example: { data: [memberExample], pagination: { page: 1, limit: 25, hasMore: false } },
  },
  {
    id: "get-member",
    method: "GET",
    path: "/members/{id}",
    tag: "Miembros",
    summary: "Obtener un miembro",
    description: "Devuelve un miembro con sus insignias.",
    scope: "READ",
    params: [{ name: "id", in: "path", type: "string", required: true, description: "Identificador del miembro." }],
    status: 200,
    example: {
      data: {
        ...memberExample,
        badges: [{ name: "Primera voz", awardedAt: "2026-11-06T12:00:00.000Z" }],
      },
    },
  },
  {
    id: "adjust-member-xp",
    method: "POST",
    path: "/members/{id}/xp",
    tag: "Miembros",
    summary: "Ajustar XP",
    description: "Suma o resta XP a un miembro y recalcula su nivel. Sirve para premiar actividad que ocurre fuera de la plataforma, como asistir a una clase presencial. Queda en el registro de actividad.",
    scope: "WRITE",
    params: [{ name: "id", in: "path", type: "string", required: true, description: "Identificador del miembro." }],
    body: [
      { name: "points", type: "integer", required: true, description: "Entre -10000 y 10000, distinto de 0." },
      { name: "note", type: "string", required: true, description: "Motivo del ajuste." },
    ],
    status: 200,
    example: { data: { id: "cmw5abc", xp: 390, level: 6 } },
  },
  {
    id: "list-courses",
    method: "GET",
    path: "/courses",
    tag: "Cursos",
    summary: "Listar cursos",
    description: "Devuelve los cursos publicados.",
    scope: "READ",
    params: pageParams,
    status: 200,
    example: {
      data: [
        {
          id: "cmw5cur",
          title: "Seguridad industrial",
          slug: "seguridad-industrial",
          summary: "Curso obligatorio de inducción.",
          access: "OPEN",
          lessonCount: 12,
          enrollmentCount: 240,
        },
      ],
      pagination: { page: 1, limit: 25, hasMore: false },
    },
  },
  {
    id: "get-course",
    method: "GET",
    path: "/courses/{id}",
    tag: "Cursos",
    summary: "Obtener un curso",
    description: "Devuelve un curso publicado con sus módulos y lecciones. No incluye el contenido de las lecciones ni las respuestas de los cuestionarios.",
    scope: "READ",
    params: [{ name: "id", in: "path", type: "string", required: true, description: "Identificador del curso." }],
    status: 200,
    example: {
      data: {
        id: "cmw5cur",
        title: "Seguridad industrial",
        slug: "seguridad-industrial",
        summary: "Curso obligatorio de inducción.",
        access: "OPEN",
        modules: [
          {
            id: "cmw5mod",
            title: "Fundamentos",
            lessons: [{ id: "cmw5lec", title: "Introducción", durationMinutes: 8 }],
          },
        ],
      },
    },
  },
  {
    id: "get-leaderboard",
    method: "GET",
    path: "/leaderboard",
    tag: "Gamificación",
    summary: "Obtener el ranking",
    description: "Devuelve hasta 50 personas ordenadas por puntos.",
    scope: "READ",
    params: [{ name: "window", in: "query", type: "string", description: "7d, 30d o all. Por defecto 30d." }],
    status: 200,
    example: {
      data: [{ rank: 1, memberId: "cmw5abc", name: "Camila Torres", level: 5, points: 340 }],
    },
  },
  {
    id: "list-events",
    method: "GET",
    path: "/events",
    tag: "Eventos",
    summary: "Listar eventos próximos",
    description: "Devuelve los eventos que aún no comienzan, del más cercano al más lejano.",
    scope: "READ",
    params: pageParams,
    status: 200,
    example: {
      data: [
        {
          id: "cmw5eve",
          title: "Clase abierta",
          description: null,
          location: "Sala 2",
          startsAt: "2026-11-20T21:00:00.000Z",
          attendeeCount: 18,
        },
      ],
      pagination: { page: 1, limit: 25, hasMore: false },
    },
  },
  {
    id: "create-invitation",
    method: "POST",
    path: "/invitations",
    tag: "Invitaciones",
    summary: "Crear una invitación",
    description: "Crea una invitación de un solo uso, válida por 14 días, y reemplaza la anterior de ese correo. La URL solo se devuelve en esta respuesta. Útil para matricular estudiantes desde otro sistema.",
    scope: "WRITE",
    body: [
      { name: "email", type: "string", required: true, description: "Correo de la persona invitada." },
      { name: "role", type: "string", description: "COMMUNITY_MANAGER, AGENT, MODERATOR, INSTRUCTOR o MEMBER. Por defecto MEMBER." },
    ],
    status: 201,
    example: {
      data: {
        email: "estudiante@ejemplo.com",
        role: "MEMBER",
        url: "https://tu-dominio.com/invite/...",
        emailSent: false,
      },
    },
  },
];

const errorSchema = {
  type: "object",
  required: ["error"],
  properties: {
    error: {
      type: "object",
      required: ["code", "message"],
      properties: { code: { type: "string" }, message: { type: "string" } },
    },
  },
};

const errorResponses: Record<number, string> = {
  400: "Datos inválidos",
  401: "Clave ausente, inválida o revocada",
  403: "La clave no tiene permiso para esta operación",
  404: "El recurso no existe en esta comunidad",
  429: "Límite de peticiones superado",
};

export function buildOpenApi(serverUrl: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const endpoint of endpoints) {
    const responses: Record<string, unknown> = {
      [endpoint.status]: {
        description: "Respuesta correcta",
        content: { "application/json": { example: endpoint.example } },
      },
    };
    for (const [status, description] of Object.entries(errorResponses)) {
      responses[status] = {
        description,
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      };
    }
    paths[endpoint.path] = {
      ...paths[endpoint.path],
      [endpoint.method.toLowerCase()]: {
        operationId: endpoint.id,
        tags: [endpoint.tag],
        summary: endpoint.summary,
        description: endpoint.description,
        parameters: endpoint.params?.map((param) => ({
          name: param.name,
          in: param.in,
          required: param.required ?? false,
          description: param.description,
          schema: { type: param.type },
        })),
        requestBody: endpoint.body && {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: endpoint.body.filter((field) => field.required).map((field) => field.name),
                properties: Object.fromEntries(
                  endpoint.body.map((field) => [field.name, { type: field.type, description: field.description }]),
                ),
              },
            },
          },
        },
        responses,
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "API de Koru Hub",
      version: "1.0.0",
      description: `API REST por comunidad. Cada clave accede solo a su comunidad y admite ${API_RATE_LIMIT} peticiones por minuto.`,
    },
    servers: [{ url: `${serverUrl}/api/v1` }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer" } },
      schemas: { Error: errorSchema },
    },
    paths,
  };
}
