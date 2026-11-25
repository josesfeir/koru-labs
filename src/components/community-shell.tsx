import { BookOpen, Calendar, Home, Settings2, Trophy, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { can, isStaff, type CommunityRole } from "@/src/lib/auth/permissions";
import { kairuEnabled } from "@/src/lib/kairu";

import { CommunityLogo } from "./community-logo";
import { PendingMaskCelebration } from "./masks";
import { NavLink } from "./nav-link";
import { NotificationBell, UserMenu } from "./site-header";
import { ThemeToggle } from "./theme-toggle";
import { VisitTracker } from "./visit-tracker";

type Props = {
  community: {
    name: string;
    slug: string;
    logoUrl: string | null;
    accentColor: string;
    timezone: string;
    whiteLabel?: { status: string } | null;
  };
  user: { id: string; name: string; image: string | null; platformRole: string };
  role: CommunityRole;
  lastActiveDay: string | null;
  children: ReactNode;
};

export function CommunityShell({ community, user, role, lastActiveDay, children }: Props) {
  const base = `/community/${community.slug}`;
  const tabs = [
    { href: base, label: "Comunidad", short: "Inicio", icon: Home, exact: true },
    { href: `${base}/courses`, label: "Cursos", short: "Cursos", icon: BookOpen },
    { href: `${base}/calendar`, label: "Calendario", short: "Eventos", icon: Calendar },
    { href: `${base}/members`, label: "Miembros", short: "Miembros", icon: Users },
    { href: `${base}/leaderboard`, label: "Ranking", short: "Ranking", icon: Trophy },
  ];
  const showAdmin = isStaff(role) && can(role, "community.read");

  return (
    // `display: contents` no altera el diseño: solo activa los estilos de Kairu.
    <div className={kairuEnabled(community) ? "kairu" : undefined} style={{ display: "contents" }}>
      <header className="community-header no-print">
        <div className="community-header__top">
          <Link className="community-id" href={base}>
            <CommunityLogo community={community} />
            <strong>{community.name}</strong>
          </Link>
          <div className="community-header__actions">
            {showAdmin && (
              <Link className="icon-button admin-shortcut" href={`${base}/admin`} aria-label="Panel de administración">
                <Settings2 size={19} aria-hidden />
              </Link>
            )}
            <ThemeToggle />
            <NotificationBell userId={user.id} />
            <UserMenu name={user.name} image={user.image} platformRole={user.platformRole} showOwnerTag={kairuEnabled(community)} />
          </div>
        </div>
        <nav className="community-tabs" aria-label="Secciones de la comunidad">
          {tabs.map((tab) => (
            <NavLink key={tab.href} href={tab.href} exact={tab.exact}>{tab.label}</NavLink>
          ))}
          {showAdmin && <NavLink href={`${base}/admin`}>Administrar</NavLink>}
        </nav>
      </header>
      {children}
      <VisitTracker slug={community.slug} timezone={community.timezone} lastDay={lastActiveDay} />
      <PendingMaskCelebration slug={community.slug} />
      <nav className="bottom-tabs no-print" aria-label="Secciones de la comunidad">
        {tabs.map((tab) => (
          <NavLink key={tab.href} href={tab.href} exact={tab.exact}>
            <tab.icon size={20} aria-hidden />
            {tab.short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
