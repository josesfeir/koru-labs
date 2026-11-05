import {
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  CircleDollarSign,
  CreditCard,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  MoreHorizontal,
  Settings,
  Sparkles,
  Users,
  UserRoundCog,
  WalletCards,
} from "lucide-react";
import { Avatar, BrandMark } from "@/src/components/brand-mark";
import { ownerDashboard } from "@/src/lib/demo-data";
import { formatMoney, formatNumber } from "@/src/lib/format";

const navigation = [
  { label: "Resumen", icon: LayoutDashboard, active: true },
  { label: "Miembros", icon: Users },
  { label: "Equipo", icon: UserRoundCog },
  { label: "Contenido", icon: BookOpen },
  { label: "Planes", icon: WalletCards },
  { label: "Finanzas", icon: CircleDollarSign },
  { label: "Analítica", icon: BarChart3 },
];

function RevenueChart() {
  const series = ownerDashboard.revenueSeries;
  const width = 720;
  const height = 230;
  const padX = 12;
  const padY = 20;
  const min = Math.min(...series.map((point) => point.value)) * 0.9;
  const max = Math.max(...series.map((point) => point.value)) * 1.05;
  const points = series.map((point, index) => {
    const x = padX + (index * (width - padX * 2)) / (series.length - 1);
    const y = padY + ((max - point.value) / (max - min)) * (height - padY * 2);
    return { ...point, x, y };
  });
  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
    .join(" ");
  const area = `${line} L${points.at(-1)?.x},${height - padY} L${points[0].x},${height - padY} Z`;

  return (
    <div className="revenue-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Ingresos mensuales de mayo a octubre"
      >
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            key={ratio}
            x1={padX}
            x2={width - padX}
            y1={padY + ratio * (height - padY * 2)}
            y2={padY + ratio * (height - padY * 2)}
            className="chart-grid"
          />
        ))}
        <path d={area} className="chart-area" />
        <path d={line} className="chart-line" />
        {points.map((point, index) => (
          <g key={point.label}>
            {index === points.length - 1 && (
              <circle
                cx={point.x}
                cy={point.y}
                r="4.5"
                className="chart-dot"
              />
            )}
            <text
              x={point.x}
              y={height + 3}
              textAnchor="middle"
              className="chart-label"
            >
              {point.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function OwnerDashboardPage() {
  const { community, metrics, actions, members } = ownerDashboard;

  return (
    <div className="owner-shell">
      <aside className="owner-sidebar">
        <BrandMark />

        <button className="community-switcher" type="button">
          <span className="community-switcher__mark">CD</span>
          <span>
            <strong>{community.name}</strong>
            <small>{community.country}</small>
          </span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>

        <nav className="owner-nav" aria-label="Navegación principal">
          <span className="owner-nav__label">Comunidad</span>
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.label}
                href={item.active ? "#resumen" : `#${item.label.toLowerCase()}`}
                className={item.active ? "is-active" : undefined}
                aria-current={item.active ? "page" : undefined}
              >
                <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="owner-sidebar__bottom">
          <a href="#ajustes">
            <Settings size={17} strokeWidth={1.8} aria-hidden="true" />
            Ajustes
          </a>
          <div className="owner-profile">
            <Avatar initials="AM" name="Antonia Morales" />
            <span>
              <strong>Antonia Morales</strong>
              <small>Propietaria</small>
            </span>
            <MoreHorizontal size={16} aria-hidden="true" />
          </div>
        </div>
      </aside>

      <div className="owner-mobile-bar">
        <BrandMark />
        <button className="icon-button" type="button" aria-label="Abrir navegación">
          <Menu size={20} />
        </button>
      </div>

      <main className="owner-main" id="resumen">
        <header className="owner-topbar">
          <div>
            <span className="owner-label">Consola de {community.name}</span>
            <span className="owner-topbar__context">Datos de demostración</span>
          </div>
          <div className="owner-topbar__actions">
            <button className="icon-button" type="button" aria-label="Notificaciones">
              <Bell size={18} />
              <span className="notification-dot" />
            </button>
            <button className="button button--quiet" type="button">
              <MessageSquareText size={16} />
              Centro de ayuda
            </button>
          </div>
        </header>

        <div className="owner-canvas">
          <section className="owner-page-heading">
            <div>
              <h1>Resumen</h1>
              <p>
                Los ingresos crecieron 8,4% y hubo 96 altas este mes.
              </p>
            </div>
            <div className="owner-page-heading__actions">
              <button className="button button--quiet" type="button">
                <Sparkles size={16} />
                Compartir reporte
              </button>
              <button className="button button--primary" type="button">
                Invitar miembro
              </button>
            </div>
          </section>

          <section className="kpi-strip" aria-label="Indicadores principales">
            <div className="kpi-strip__item">
              <span>Ingresos de octubre</span>
              <strong>{formatMoney(metrics.revenue, community.currency, community.locale)}</strong>
              <small>+{formatMoney(2160000, community.currency, community.locale)} vs. septiembre</small>
            </div>
            <div className="kpi-strip__item">
              <span>Suscripciones activas</span>
              <strong>{formatNumber(metrics.activeSubscriptions, community.locale)}</strong>
              <small>96 se unieron este mes</small>
            </div>
            <div className="kpi-strip__item">
              <span>Crecimiento mensual</span>
              <strong>+{metrics.monthlyGrowth}%</strong>
              <small>Contra los 30 días anteriores</small>
            </div>
            <div className="kpi-strip__item">
              <span>Churn</span>
              <strong>{metrics.churn}%</strong>
              <small>Meta mensual: por debajo de 3%</small>
            </div>
          </section>

          <div className="owner-primary-grid">
            <section className="owner-panel revenue-panel">
              <div className="panel-heading">
                <div>
                  <h2>Ingresos recurrentes</h2>
                  <p>Últimos seis meses, antes de retiros</p>
                </div>
                <div className="chart-summary">
                  <strong>{formatMoney(metrics.revenue, community.currency, community.locale)}</strong>
                  <span>Octubre</span>
                </div>
              </div>
              <RevenueChart />
            </section>

            <aside className="owner-panel action-panel">
              <div className="panel-heading">
                <div>
                  <h2>Requiere acción</h2>
                  <p>3 tareas pendientes</p>
                </div>
              </div>
              <div className="action-list">
                {actions.map((action) => (
                  <a href="#acciones" key={action.label} className="action-row">
                    <span
                      className={`action-row__mark ${action.urgent ? "is-urgent" : ""}`}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{action.label}</strong>
                      <small>{action.meta}</small>
                    </span>
                    <span aria-hidden="true">→</span>
                  </a>
                ))}
              </div>
              <a className="button button--quiet action-panel__button" href="#acciones">
                Ver todas las tareas
              </a>
            </aside>
          </div>

          <div className="owner-secondary-grid">
            <section className="owner-panel team-panel">
              <div className="panel-heading">
                <div>
                  <h2>Equipo de la comunidad</h2>
                  <p>4 personas con acceso operativo</p>
                </div>
                <a href="#equipo">Ver equipo</a>
              </div>
              <div className="team-table-wrap">
                <table className="team-table">
                  <thead>
                    <tr>
                      <th>Persona</th>
                      <th>Rol</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((member) => (
                      <tr key={member.email}>
                        <td>
                          <span className="team-person">
                            <Avatar
                              initials={member.name
                                .split(" ")
                                .map((part) => part[0])
                                .join("")
                                .slice(0, 2)}
                              name={member.name}
                              size="small"
                            />
                            <span>
                              <strong>{member.name}</strong>
                              <small>{member.email}</small>
                            </span>
                          </span>
                        </td>
                        <td>{member.role}</td>
                        <td>
                          <span className="status-text">
                            <span aria-hidden="true" /> {member.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <aside className="owner-panel finance-panel">
              <div className="panel-heading">
                <div>
                  <h2>Próximo retiro</h2>
                  <p>Cuenta bancaria terminada en 4821</p>
                </div>
                <CreditCard size={18} aria-hidden="true" />
              </div>
              <strong className="finance-panel__amount">
                {formatMoney(8420000, community.currency, community.locale)}
              </strong>
              <p className="finance-panel__note">
                Disponible después de confirmar 6 pagos de la semana.
              </p>
              <div className="finance-panel__split">
                <span>
                  <small>Pagos confirmados</small>
                  <strong>6</strong>
                </span>
                <span>
                  <small>Por confirmar</small>
                  <strong>2</strong>
                </span>
              </div>
              <button className="button button--quiet" type="button">
                Revisar retiros
              </button>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
