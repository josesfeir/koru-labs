import { describe, expect, it } from "vitest";

import { hostWithoutPort, normalizeDomain } from "./domain";

describe("normalizeDomain", () => {
  it("cleans what people paste", () => {
    expect(normalizeDomain("https://Academia.cl/")).toBe("academia.cl");
    expect(normalizeDomain("aula.universidad.edu.ar/login?x=1")).toBe("aula.universidad.edu.ar");
  });

  it("rejects things that are not hostnames", () => {
    expect(normalizeDomain("academia")).toBeNull();
    expect(normalizeDomain("192.168.0.1")).toBeNull();
    expect(normalizeDomain("-mal.cl")).toBeNull();
    expect(normalizeDomain("a b.cl")).toBeNull();
    expect(normalizeDomain("")).toBeNull();
  });

  it("rejects shared infrastructure domains", () => {
    expect(normalizeDomain("mi-app.vercel.app")).toBeNull();
    expect(normalizeDomain("vercel.com")).toBeNull();
  });
});

describe("hostWithoutPort", () => {
  it("removes the port and lowercases", () => {
    expect(hostWithoutPort("Academia.cl:3000")).toBe("academia.cl");
    expect(hostWithoutPort(null)).toBe("");
  });
});
