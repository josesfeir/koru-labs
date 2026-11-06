import { Check } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { spiralPath } from "@/src/components/brand";
import { SiteHeader } from "@/src/components/site-header";
import { getCurrentUser } from "@/src/lib/auth/session";

const features = [
  ["Conversación", "Un muro con categorías, comentarios y me gusta. Publicar es tan simple como en cualquier red social, pero en tu espacio y con tus reglas."],
  ["Aula", "Cursos con módulos, video, lecciones escritas, cuestionarios y certificados. Cada miembro retoma donde lo dejó."],
  ["Progreso", "Cada aporte suma puntos. Niveles, rachas, insignias y ranking hacen visible el avance y pueden desbloquear cursos."],
  ["Calendario", "Sesiones en vivo con confirmación de asistencia, siempre en la hora de tu comunidad."],
];

const ownerPowers = [
  "Marca propia: nombre, logo, portada, color y reglas",
  "Equipo con roles: administración, moderación, instrucción y soporte",
  "Reglas de puntos, nombres de nivel e insignias a tu medida",
  "Miembros, solicitudes, planes y accesos desde un solo panel",
  "Registro de actividad de cada acción sensible",
];

export default async function HomePage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div>
            <h1>Tu comunidad crece cuando cada persona avanza.</h1>
            <p>
              Koru Hub reúne conversación, cursos, eventos y gamificación en un solo lugar.
              Fácil para tus miembros, y con todo el control para ti.
            </p>
            <div className="hero__actions">
              <Link className="button button--primary" href="/register?next=/new">Crear mi comunidad</Link>
              <Link className="button button--quiet" href="/discover">Explorar comunidades</Link>
            </div>
          </div>
          <svg className="hero-spiral" viewBox="0 0 100 100" aria-hidden="true">
            <path d={spiralPath(100, 2.6, 9)} pathLength={100} />
            <circle cx="50" cy="50" r="5.5" />
          </svg>
        </section>

        <section className="landing-section">
          <h2>Todo lo que tu comunidad necesita, sin saltar entre herramientas.</h2>
          <div className="feature-rows">
            {features.map(([title, text]) => (
              <div className="feature-row" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="landing-section owner-split">
          <h2 style={{ fontSize: "clamp(1.9rem, 3.8vw, 3rem)", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.08 }}>
            Tú diriges. La plataforma se encarga del resto.
          </h2>
          <ul>
            {ownerPowers.map((power) => (
              <li key={power}>
                <Check size={18} aria-hidden />
                {power}
              </li>
            ))}
          </ul>
        </section>

        <section className="landing-section closing">
          <h2>Empieza hoy tu comunidad.</h2>
          <p>Créala en un par de minutos y publica tu primer curso cuando quieras.</p>
          <Link className="button button--primary" href="/register?next=/new">Crear mi comunidad</Link>
        </section>
      </main>
      <footer className="site-footer">
        <span>Koru Hub</span>
        <Link href="/discover">Descubrir comunidades</Link>
      </footer>
    </>
  );
}
