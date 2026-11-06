import { Bell } from "lucide-react";
import Link from "next/link";

import { logout } from "@/src/actions/auth";
import { getHostBrand, type Brand } from "@/src/lib/brand";
import { isPlatformOwner } from "@/src/lib/auth/platform";
import { getCurrentUser } from "@/src/lib/auth/session";
import { prisma } from "@/src/lib/db";

import { BrandMark } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { Avatar } from "./ui";

export async function NotificationBell({ userId }: { userId: string }) {
  const unread = await prisma.notification.count({ where: { userId, readAt: null } });
  return (
    <Link className="icon-button" href="/notifications" aria-label={`Notificaciones, ${unread} sin leer`}>
      <Bell size={19} aria-hidden />
      {unread > 0 && <span className="icon-button__count">{unread > 9 ? "9+" : unread}</span>}
    </Link>
  );
}

export function UserMenu({
  name,
  image,
  platformRole,
}: {
  name: string;
  image: string | null;
  platformRole: string;
}) {
  return (
    <details className="user-menu">
      <summary aria-label="Abrir menú de cuenta">
        <Avatar name={name} image={image} size="small" />
      </summary>
      <div className="user-menu__panel">
        <strong>{name}</strong>
        <Link href="/dashboard">Mis comunidades</Link>
        <Link href="/settings">Mi cuenta</Link>
        {isPlatformOwner({ platformRole }) && <Link href="/platform">Plataforma</Link>}
        <form action={logout}>
          <button type="submit">Cerrar sesión</button>
        </form>
      </div>
    </details>
  );
}

export async function SiteHeader({ brand }: { brand?: Brand }) {
  const user = await getCurrentUser();
  const resolved = brand ?? (await getHostBrand());
  return (
    <header className="site-header">
      <BrandMark href={user ? "/dashboard" : "/"} brand={resolved} />
      {!resolved.whiteLabel && (
        <nav className="site-header__nav" aria-label="Principal">
          <Link href="/discover">Descubrir</Link>
          {user && <Link href="/dashboard">Mis comunidades</Link>}
          <Link href="/docs">Documentación</Link>
        </nav>
      )}
      <div className="site-header__actions">
        <ThemeToggle />
        {user ? (
          <>
            <NotificationBell userId={user.id} />
            <UserMenu name={user.name} image={user.image} platformRole={user.platformRole} />
          </>
        ) : (
          <>
            <Link className="site-header__login" href="/login">Entrar</Link>
            <Link className="button button--primary button--small" href="/register">Crear cuenta</Link>
          </>
        )}
      </div>
    </header>
  );
}
