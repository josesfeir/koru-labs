import {
  Award,
  BookOpen,
  Flame,
  GraduationCap,
  Heart,
  MessageCircle,
  MessagesSquare,
  Star,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { platformOwnerLogo, platformOwnerTitle } from "@/src/lib/platform-owner";
import { initials } from "@/src/lib/format";
import { badgeIconArt, levelIcon } from "@/src/lib/kairu";

export function Avatar({
  name,
  image,
  size = "medium",
}: {
  name: string;
  image?: string | null;
  size?: "small" | "medium" | "large";
}) {
  return (
    <span className={`avatar avatar--${size}`} aria-hidden="true">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- URLs externas elegidas por cada persona
        <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

/** Dentro de `.kairu` el número se cambia por la ilustración del nivel (ver globals.css). */
export function LevelChip({ level }: { level: number }) {
  const art = levelIcon(level);
  return (
    <span
      className="level-chip"
      title={`Nivel ${level}`}
      data-art={art ? "" : undefined}
      style={art ? ({ "--kairu-art": `url(${art})` } as CSSProperties) : undefined}
    >
      <span className="sr-only">Nivel </span>
      <span className="level-chip__number">{level}</span>
    </span>
  );
}

/** Distintivo del Platform Owner: el emblema de Jefe Tribal con su nombre. */
export function PlatformOwnerTag({ withLogo = true }: { withLogo?: boolean }) {
  return (
    <span className="tag tag--copper owner-tag">
      {/* eslint-disable-next-line @next/next/no-img-element -- emblema estático */}
      {withLogo && <img src={platformOwnerLogo} alt="" width={18} height={18} />}
      {platformOwnerTitle}
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Pager({ basePath, page, hasNext, params }: { basePath: string; page: number; hasNext: boolean; params?: Record<string, string> }) {
  if (page <= 1 && !hasNext) return null;
  const href = (target: number) => {
    const search = new URLSearchParams({ ...params, page: String(target) });
    return `${basePath}?${search}`;
  };
  return (
    <nav className="pager" aria-label="Paginación">
      {page > 1 ? <Link className="button button--quiet" href={href(page - 1)}>Anterior</Link> : <span />}
      <span>Página {page}</span>
      {hasNext ? <Link className="button button--quiet" href={href(page + 1)}>Siguiente</Link> : <span />}
    </nav>
  );
}

const badgeIcons: Record<string, LucideIcon> = {
  award: Award,
  message: MessageCircle,
  messages: MessagesSquare,
  heart: Heart,
  book: BookOpen,
  graduation: GraduationCap,
  flame: Flame,
  star: Star,
};

/** Dentro de `.kairu` el icono se cambia por la insignia ilustrada (ver globals.css). */
export function BadgeIcon({ icon, size = 20 }: { icon: string; size?: number }) {
  const Icon = badgeIcons[icon] ?? Award;
  return (
    <span className="badge-art" style={{ "--kairu-art": `url(${badgeIconArt(icon)})` } as CSSProperties}>
      <Icon size={size} aria-hidden />
    </span>
  );
}

export const badgeIconOptions = [
  ["award", "Medalla"],
  ["star", "Estrella"],
  ["flame", "Llama"],
  ["heart", "Corazón"],
  ["book", "Libro"],
  ["graduation", "Graduación"],
  ["message", "Mensaje"],
  ["messages", "Conversación"],
] as const;

export function PageHeading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="page-heading__actions">{children}</div>}
    </header>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  small,
}: {
  children: ReactNode;
  variant?: "primary" | "quiet" | "danger";
  small?: boolean;
}) {
  return (
    <button className={`button button--${variant}${small ? " button--small" : ""}`} type="submit">
      {children}
    </button>
  );
}

export function communityAccent(color: string) {
  return { "--accent": color } as React.CSSProperties;
}
