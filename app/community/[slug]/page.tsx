import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  Flame,
  Menu,
  MessageCircle,
  Play,
  Search,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { Avatar, BrandMark } from "@/src/components/brand-mark";
import { memberHome } from "@/src/lib/demo-data";

const activity = [
  {
    name: "Florencia Alarcón",
    initials: "FA",
    time: "Hace 18 min",
    text: "compartió una colección de referencias para sistemas de color.",
    kind: "Colección",
  },
  {
    name: "Martín Rojas",
    initials: "MR",
    time: "Hace 42 min",
    text: "terminó el módulo 8 de Diseño de sistemas para equipos.",
    kind: "Lección",
  },
  {
    name: "Lucía Pérez",
    initials: "LP",
    time: "Hace 1 h",
    text: "obtuvo la insignia Constancia de 10 días.",
    kind: "Insignia",
  },
];

export default function CommunityPage() {
  return (
    <div className="community-shell">
      <header className="community-header">
        <BrandMark href="/community/circulo-de-diseno" />
        <nav className="community-nav" aria-label="Navegación de la comunidad">
          <a className="is-active" href="#inicio">
            Inicio
          </a>
          <a href="#cursos">Cursos</a>
          <a href="#comunidad">Comunidad</a>
          <a href="#calendario">Calendario</a>
        </nav>
        <div className="community-header__actions">
          <button className="icon-button icon-button--light" type="button" aria-label="Buscar">
            <Search size={19} />
          </button>
          <button className="icon-button icon-button--light" type="button" aria-label="Notificaciones">
            <Bell size={19} />
          </button>
          <button className="member-menu" type="button">
            <Avatar initials="MC" name="Matías Contreras" />
            <ChevronDown size={15} aria-hidden="true" />
          </button>
          <button className="icon-button community-menu" type="button" aria-label="Abrir navegación">
            <Menu size={20} />
          </button>
        </div>
      </header>

      <main className="community-main" id="inicio">
        <section className="community-welcome">
          <div>
            <p className="community-welcome__date">Martes, 4 de noviembre</p>
            <h1>¿Qué quieres aprender hoy, Matías?</h1>
          </div>
          <p className="community-welcome__intro">
            Hay una sesión en vivo mañana y una nueva ruta de cursos esperándote.
          </p>
        </section>

        <section className="community-hero-grid">
          <article className="announcement">
            <div className="announcement__date">
              <CalendarDays size={19} aria-hidden="true" />
              <span>
                <strong>12 NOV</strong>
                18:30 h
              </span>
            </div>
            <div className="announcement__body">
              <p>Sesión en vivo</p>
              <h2>Sistemas que sobreviven al crecimiento</h2>
              <p className="announcement__copy">
                Camila explica cómo mantener la calidad y la claridad cuando un
                equipo, un producto y una comunidad crecen al mismo ritmo.
              </p>
              <div className="announcement__author">
                <Avatar initials="CT" name="Camila Torres" />
                <span>
                  <strong>Camila Torres</strong>
                  <small>Directora de la comunidad</small>
                </span>
              </div>
              <button className="button button--ink" type="button">
                Reservar mi lugar
                <ArrowRight size={17} />
              </button>
            </div>
            <div className="announcement__art" aria-hidden="true">
              <span className="announcement__disc" />
              <span className="announcement__rule announcement__rule--one" />
              <span className="announcement__rule announcement__rule--two" />
              <span className="announcement__word">CRECER</span>
            </div>
          </article>

          <aside className="member-progress" aria-label="Tu progreso">
            <div className="member-progress__top">
              <span>Tu impulso</span>
              <strong>¡Vas muy bien!</strong>
            </div>
            <div className="member-progress__stats">
              <div>
                <Flame size={20} aria-hidden="true" />
                <strong>{memberHome.stats.streak}</strong>
                <span>días seguidos</span>
              </div>
              <div>
                <Sparkles size={20} aria-hidden="true" />
                <strong>{memberHome.stats.xp.toLocaleString("es-CL")}</strong>
                <span>puntos XP</span>
              </div>
              <div>
                <Trophy size={20} aria-hidden="true" />
                <strong>#{memberHome.stats.rank}</strong>
                <span>en la comunidad</span>
              </div>
            </div>
            <div className="member-progress__bar">
              <span style={{ width: "72%" }} />
            </div>
            <p>160 XP para el siguiente nivel</p>
          </aside>
        </section>

        <section className="community-section" id="cursos">
          <div className="community-section__heading">
            <div>
              <h2>Continúa donde quedaste</h2>
              <p>Tu próxima acción, sin perder el contexto.</p>
            </div>
            <a href="#cursos">
              Ver todos los cursos <ArrowRight size={16} />
            </a>
          </div>
          <div className="course-list">
            {memberHome.lessons.map((lesson, index) => (
              <article className="course-row" key={lesson.title}>
                <div className={`course-row__art course-row__art--${lesson.tone}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <BookOpen size={28} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div className="course-row__body">
                  <h3>{lesson.title}</h3>
                  <p>{lesson.meta}</p>
                  {lesson.progress > 0 ? (
                    <div className="course-progress">
                      <span style={{ width: `${lesson.progress}%` }} />
                    </div>
                  ) : (
                    <span className="course-row__new">Disponible ahora</span>
                  )}
                </div>
                <button
                  className="course-row__action"
                  type="button"
                  aria-label={`${lesson.progress > 0 ? "Continuar" : "Comenzar"} ${lesson.title}`}
                >
                  {lesson.progress > 0 ? <Check size={18} /> : <Play size={18} />}
                </button>
              </article>
            ))}
          </div>
        </section>

        <section className="community-section community-lower-grid" id="comunidad">
          <div>
            <div className="community-section__heading">
              <div>
                <h2>La comunidad está activa</h2>
                <p>Lo que está pasando entre tus compañeros.</p>
              </div>
            </div>
            <div className="activity-feed">
              {activity.map((item) => (
                <article className="activity-item" key={item.name}>
                  <Avatar initials={item.initials} name={item.name} />
                  <div>
                    <p>
                      <strong>{item.name}</strong> {item.text}
                    </p>
                    <span>{item.time}</span>
                  </div>
                  <span className="activity-item__kind">{item.kind}</span>
                </article>
              ))}
            </div>
          </div>

          <aside className="people-panel">
            <div className="people-panel__heading">
              <div>
                <h2>Personas para conocer</h2>
                <p>12 miembros cerca de tu nivel.</p>
              </div>
              <Users size={19} aria-hidden="true" />
            </div>
            <div className="people-list">
              {memberHome.people.map((person) => (
                <a href="#persona" key={person.name}>
                  <Avatar initials={person.initials} name={person.name} />
                  <span>
                    <strong>{person.name}</strong>
                    <small>{person.activity}</small>
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              ))}
            </div>
            <a className="button button--outline" href="#explorar">
              <Compass size={17} />
              Explorar miembros
            </a>
          </aside>
        </section>

        <section className="community-prompt">
          <div>
            <MessageCircle size={25} aria-hidden="true" />
            <h2>¿Qué quieres compartir hoy?</h2>
            <p>Una pregunta, una idea o un trabajo en progreso.</p>
          </div>
          <button className="button button--ink" type="button">
            Crear publicación
          </button>
        </section>
      </main>
    </div>
  );
}
