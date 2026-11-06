const HOSTNAME = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** Dominios compartidos: nunca pueden pertenecer a una sola comunidad. */
const RESERVED_SUFFIXES = ["vercel.app", "vercel.com", "localhost", "neon.tech"];

/** Acepta lo que una persona pegaría ("https://Academia.cl/") y devuelve solo el host. */
export function normalizeDomain(input: string) {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/\.$/, "");
  if (!HOSTNAME.test(host)) return null;
  if (RESERVED_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))) return null;
  return host;
}

export function hostWithoutPort(host: string | null | undefined) {
  return (host ?? "").toLowerCase().split(":")[0];
}
