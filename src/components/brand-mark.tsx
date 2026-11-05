import Link from "next/link";
import Image from "next/image";

export function BrandMark({ href = "/owner" }: { href?: string }) {
  return (
    <Link className="brand-mark" href={href} aria-label="Koru Labs, inicio">
      <span className="brand-mark__symbol" aria-hidden="true">
        <Image
          src="/koru-logo-transparent.png"
          alt=""
          width={36}
          height={36}
          priority
        />
      </span>
      <span className="brand-mark__word">
        <strong>KORU</strong>
        <small>LABS</small>
      </span>
    </Link>
  );
}

export function Avatar({
  initials,
  name,
  size = "medium",
}: {
  initials: string;
  name: string;
  size?: "small" | "medium" | "large";
}) {
  const tone = initials.charCodeAt(0) % 6;
  return (
    <span
      className={`avatar avatar--${size} avatar--tone-${tone}`}
      aria-label={name}
      title={name}
    >
      {initials}
    </span>
  );
}
