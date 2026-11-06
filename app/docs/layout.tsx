import type { Metadata } from "next";

import { NavLink } from "@/src/components/nav-link";
import { SiteHeader } from "@/src/components/site-header";

export const metadata: Metadata = { title: { default: "Documentación", template: "%s · Documentación de Koru Hub" } };

const pages = [
  { href: "/docs", label: "Primeros pasos", exact: true },
  { href: "/docs/api", label: "Referencia de la API" },
  { href: "/docs/instituciones", label: "Instituciones" },
  { href: "/docs/white-label", label: "Marca blanca" },
];

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <div className="docs-shell">
        <nav className="docs-nav" aria-label="Documentación">
          <strong>Documentación</strong>
          {pages.map((page) => (
            <NavLink key={page.href} href={page.href} exact={page.exact}>{page.label}</NavLink>
          ))}
          <a href="/api/v1/openapi.json">OpenAPI (JSON)</a>
        </nav>
        <main className="docs-main">{children}</main>
      </div>
    </>
  );
}
