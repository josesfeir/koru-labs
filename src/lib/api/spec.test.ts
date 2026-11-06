import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { buildOpenApi, endpoints } from "./spec";

function routeFile(apiPath: string) {
  const segments = apiPath.replace(/\{(\w+)\}/g, "[$1]");
  return path.resolve(__dirname, `../../../app/api/v1${segments}/route.ts`);
}

describe("public API contract", () => {
  it.each(endpoints.map((endpoint) => [endpoint.method, endpoint.path] as const))(
    "%s %s is implemented",
    (method, apiPath) => {
      const file = routeFile(apiPath);
      expect(existsSync(file)).toBe(true);
      expect(readFileSync(file, "utf8")).toContain(`export const ${method}`);
    },
  );

  it("gives every operation a unique id", () => {
    const ids = endpoints.map((endpoint) => endpoint.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("requires WRITE for every mutation", () => {
    for (const endpoint of endpoints.filter((item) => item.method !== "GET")) {
      expect(endpoint.scope).toBe("WRITE");
    }
  });

  it("never documents quiz answers", () => {
    expect(JSON.stringify(endpoints)).not.toContain("correctIndex");
  });

  it("builds an OpenAPI document with every path", () => {
    const document = buildOpenApi("https://ejemplo.com");
    expect(document.openapi).toBe("3.1.0");
    expect(document.servers[0].url).toBe("https://ejemplo.com/api/v1");
    for (const endpoint of endpoints) expect(document.paths[endpoint.path]).toBeDefined();
  });
});
