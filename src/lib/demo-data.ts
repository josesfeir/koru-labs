export const ownerDashboard = {
  community: {
    name: "Círculo de Diseño",
    initials: "CD",
    country: "Chile",
    currency: "CLP",
    locale: "es-CL",
  },
  metrics: {
    revenue: 28460000,
    activeSubscriptions: 1284,
    monthlyGrowth: 8.4,
    churn: 2.1,
  },
  revenueSeries: [
    { label: "May", value: 18400000 },
    { label: "Jun", value: 21100000 },
    { label: "Jul", value: 20600000 },
    { label: "Ago", value: 24800000 },
    { label: "Sep", value: 26300000 },
    { label: "Oct", value: 28460000 },
  ],
  members: [
    { name: "Camila Torres", email: "camila@ejemplo.cl", role: "Administradora", status: "Activa" },
    { name: "Tomás Rivera", email: "tomas@ejemplo.cl", role: "Agente", status: "Activo" },
    { name: "Javiera Soto", email: "javiera@ejemplo.cl", role: "Moderadora", status: "Activa" },
    { name: "Nicolás Vega", email: "nicolas@ejemplo.cl", role: "Instructor", status: "Activo" },
  ],
  actions: [
    { label: "Aprobar ingreso", meta: "2 solicitudes esperando", urgent: true },
    { label: "Revisar reembolso", meta: "Solicitado hace 18 min", urgent: false },
    { label: "Publicar módulo", meta: "Borrador listo", urgent: false },
  ],
};

export const memberHome = {
  community: "Círculo de Diseño",
  announcement: {
    title: "Sesión en vivo: sistemas que sobreviven al crecimiento",
    date: "Jueves, 12 de noviembre · 18:30",
    author: "Camila Torres",
  },
  stats: {
    streak: 12,
    xp: 2840,
    rank: 18,
  },
  lessons: [
    { title: "Diseño de sistemas para equipos", meta: "Curso · 8 de 12", progress: 66, tone: "lime" },
    { title: "Portfolio que explica decisiones", meta: "Curso · 3 de 7", progress: 42, tone: "blue" },
    { title: "Dirección de arte freelance", meta: "Curso · Nuevo", progress: 0, tone: "warm" },
  ],
  people: [
    { name: "Florencia", initials: "FA", activity: "Compartió una colección" },
    { name: "Martín", initials: "MR", activity: "Terminó una lección" },
    { name: "Lucía", initials: "LP", activity: "obtuvo una insignia" },
  ],
};
