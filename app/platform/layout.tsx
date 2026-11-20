import { Building2, LayoutDashboard, Palette, Users } from "lucide-react";
import type { Metadata } from "next";

import { NavLink } from "@/src/components/nav-link";
import { SiteHeader } from "@/src/components/site-header";
import { requirePlatformPage } from "@/src/lib/auth/platform";
import { platformOwnerLogo, platformOwnerTitle } from "@/src/lib/platform-owner";

export const metadata: Metadata = { title: { default: "Plataforma", template: "%s · Plataforma" } };

const sections = [
  { href: "/platform", label: "Resumen", icon: LayoutDashboard, exact: true },
  { href: "/platform/white-label", label: "Marca blanca", icon: Palette },
  { href: "/platform/communities", label: "Comunidades", icon: Building2 },
  { href: "/platform/users", label: "Usuarios", icon: Users },
];

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  await requirePlatformPage();
  return (
    <>
      <SiteHeader />
      <div className="admin-shell">
        <nav className="admin-nav" aria-label="Plataforma">
          <div className="owner-badge">
            {/* eslint-disable-next-line @next/next/no-img-element -- emblema estático */}
            <img src={platformOwnerLogo} alt="" width={44} height={44} />
            <span>
              <strong>{platformOwnerTitle}</strong>
              <small>Panel de la plataforma</small>
            </span>
          </div>
          {sections.map((section) => (
            <NavLink key={section.href} href={section.href} exact={section.exact}>
              <section.icon size={17} aria-hidden />
              {section.label}
            </NavLink>
          ))}
        </nav>
        <main className="admin-main">{children}</main>
      </div>
    </>
  );
}
