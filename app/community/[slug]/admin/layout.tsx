import {
  BookOpen,
  ClipboardCheck,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  Palette,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { redirect } from "next/navigation";

import { CommunityShell } from "@/src/components/community-shell";
import { NavLink } from "@/src/components/nav-link";
import { requireMember } from "@/src/lib/auth/guards";
import { can, isStaff, type Permission } from "@/src/lib/auth/permissions";
import { paymentsEnabled } from "@/src/lib/organization";

const sections: { path: string; label: string; icon: typeof Users; permission: Permission }[] = [
  { path: "", label: "Resumen", icon: LayoutDashboard, permission: "analytics.read" },
  { path: "/members", label: "Miembros", icon: Users, permission: "members.read" },
  { path: "/team", label: "Equipo e invitaciones", icon: UserPlus, permission: "members.invite" },
  { path: "/content", label: "Cursos", icon: BookOpen, permission: "content.manage_courses" },
  { path: "/grading", label: "Evaluaciones", icon: ClipboardCheck, permission: "grades.grade" },
  { path: "/gamification", label: "Gamificación", icon: Sparkles, permission: "gamification.manage" },
  { path: "/plans", label: "Planes y pagos", icon: CreditCard, permission: "billing.read" },
  { path: "/moderation", label: "Moderación", icon: Shield, permission: "moderation.manage" },
  { path: "/settings", label: "Ajustes", icon: Settings, permission: "community.update" },
  { path: "/audit", label: "Actividad", icon: ScrollText, permission: "audit.read" },
  { path: "/marketing", label: "Pixel de Meta", icon: Megaphone, permission: "marketing.manage" },
  { path: "/white-label", label: "Marca blanca", icon: Palette, permission: "whitelabel.manage" },
  { path: "/api", label: "API", icon: KeyRound, permission: "api.manage" },
];

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { community, user, member } = await requireMember(slug);
  if (!isStaff(member.role)) redirect(`/community/${slug}`);
  const base = `/community/${slug}/admin`;
  const allowed = sections.filter(
    (section) =>
      can(member.role, section.permission) &&
      (section.path !== "/plans" || paymentsEnabled(community.organizationType)),
  );

  return (
    <CommunityShell community={community} user={user} role={member.role} lastActiveDay={member.lastActiveDay}>
      <div className="admin-shell community-page">
        <nav className="admin-nav" aria-label="Administración">
          {allowed.map((section) => (
            <NavLink key={section.path} href={`${base}${section.path}`} exact={section.path === ""}>
              <section.icon size={17} aria-hidden />
              {section.label}
            </NavLink>
          ))}
        </nav>
        <main className="admin-main">{children}</main>
      </div>
    </CommunityShell>
  );
}
