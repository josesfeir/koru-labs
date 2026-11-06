import { NextResponse } from "next/server";

import { buildOpenApi } from "@/src/lib/api/spec";
import { appUrl } from "@/src/lib/email";

/** Público a propósito: describe la API, no expone datos. */
export function GET() {
  return NextResponse.json(buildOpenApi(appUrl()));
}
