import Image from "next/image";
import Link from "next/link";

export function BrandMark({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link className="brand" href={href} aria-label="Koru Hub, inicio">
      <Image src="/koru-logo-transparent.png" alt="" width={32} height={30} priority />
      {!compact && (
        <span className="brand__word">
          Koru <span>Hub</span>
        </span>
      )}
    </Link>
  );
}

/** Espiral de Arquímedes: la misma forma del logo, generada para poder medir progreso. */
export function spiralPath(size: number, turns: number, inner: number) {
  const center = size / 2;
  const outer = size / 2 - 3;
  const steps = Math.round(turns * 36);
  const points: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2 + Math.PI * 0.55;
    const radius = inner + (outer - inner) * t;
    const x = center + Math.cos(angle) * radius;
    const y = center + Math.sin(angle) * radius;
    points.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return points.join(" ");
}

/** El avance hacia el siguiente nivel desenrolla la espiral desde su núcleo. */
export function KoruProgress({
  percent,
  size = 88,
  label,
}: {
  percent: number;
  size?: number;
  label: string;
}) {
  const path = spiralPath(100, 2.4, 9);
  return (
    <svg
      className="koru-progress"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={label}
    >
      <path className="koru-progress__track" d={path} pathLength={100} />
      <path
        className="koru-progress__value"
        d={path}
        pathLength={100}
        strokeDasharray={`${Math.max(percent, 2)} 100`}
      />
      <circle className="koru-progress__core" cx="50" cy="50" r="5.5" />
    </svg>
  );
}
