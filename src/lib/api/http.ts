import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { UserError } from "../action";
import { createToken, hashToken } from "../auth/tokens";
import { prisma } from "../db";
import { rateLimit } from "../rate-limit";
import { API_KEY_PREFIX, API_RATE_LIMIT } from "./http-constants";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export function generateApiKey() {
  const key = `${API_KEY_PREFIX}${createToken()}`;
  return { key, keyHash: hashToken(key), prefix: key.slice(0, 11) };
}

/** Una clave de escritura también lee; una de lectura nunca escribe. */
export function scopeAllows(granted: "READ" | "WRITE", required: "READ" | "WRITE") {
  return required === "READ" || granted === "WRITE";
}

export function parsePagination(url: URL) {
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const requested = Number.parseInt(url.searchParams.get("limit") ?? "25", 10) || 25;
  const limit = Math.min(100, Math.max(1, requested));
  return { page, limit, skip: (page - 1) * limit };
}

/** Pide `limit + 1` filas al consultar y usa esto para saber si hay otra página. */
export function paginated<T>(rows: T[], { page, limit }: { page: number; limit: number }) {
  return { data: rows.slice(0, limit), pagination: { page, limit, hasMore: rows.length > limit } };
}

async function authenticate(request: Request, required: "READ" | "WRITE") {
  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match || !match[1].startsWith(API_KEY_PREFIX)) {
    throw new ApiError(401, "unauthorized", "Falta una clave de API válida en el encabezado Authorization.");
  }
  const key = await prisma.apiKey.findUnique({
    where: { keyHash: hashToken(match[1]) },
    include: { community: true, createdBy: { select: { id: true, name: true } } },
  });
  if (!key || key.revokedAt || key.community.deletedAt || key.community.suspendedAt) {
    throw new ApiError(401, "unauthorized", "La clave de API no es válida o fue revocada.");
  }
  if (!scopeAllows(key.scope, required)) {
    throw new ApiError(403, "insufficient_scope", "Esta clave solo permite lectura.");
  }
  await rateLimit(`api:${key.id}`, API_RATE_LIMIT, 60);
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 60_000) {
    await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
  }
  return key;
}

export type ApiContext<P> = {
  community: Awaited<ReturnType<typeof authenticate>>["community"];
  key: Awaited<ReturnType<typeof authenticate>>;
  request: Request;
  url: URL;
  params: P;
};

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

/** Todo endpoint pasa por aquí: el tenant sale siempre de la clave, nunca de la petición. */
export function apiRoute<P = Record<string, never>>(
  scope: "READ" | "WRITE",
  handler: (context: ApiContext<P>) => Promise<unknown>,
  options: { status?: number } = {},
) {
  return async (request: Request, segment: { params: Promise<P> }) => {
    try {
      const key = await authenticate(request, scope);
      const body = await handler({
        community: key.community,
        key,
        request,
        url: new URL(request.url),
        params: await segment.params,
      });
      return NextResponse.json(body, {
        status: options.status ?? 200,
        headers: { "Cache-Control": "no-store" },
      });
    } catch (error) {
      if (error instanceof ApiError) return errorResponse(error.status, error.code, error.message);
      if (error instanceof ZodError) {
        return errorResponse(400, "invalid_request", error.issues[0]?.message ?? "Datos inválidos.");
      }
      if (error instanceof UserError) return errorResponse(429, "rate_limited", "Superaste el límite de peticiones.");
      console.error(error);
      return errorResponse(500, "internal_error", "No pudimos completar la petición.");
    }
  };
}

export async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "invalid_json", "El cuerpo debe ser JSON válido.");
  }
}
