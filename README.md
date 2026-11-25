# Koru Hub

Plataforma multi-comunidad tipo Skool: conversación, cursos, eventos y gamificación para los miembros, y un panel completo para quien dirige la comunidad.

Hecha con Next.js 16, React 19, Prisma 7 y PostgreSQL. Lista para desplegar en Vercel.

## Qué incluye

Hay tres perfiles: **Jefe Tribal** (el Platform owner, dueño de la plataforma), **Community owner** (quien dirige una comunidad) y **Estudiante**. El community owner suma a su equipo administradores, community managers, docentes, ayudantes, moderadores y soporte, cada uno con permisos acotados.

Al registrarse se elige entrar como estudiante, creador o institución. Un creador puede vender planes; una institución no cobra acceso y sus estudiantes entran por invitación o aprobación.

**Para estudiantes**

- Muro con categorías, comentarios con respuestas, me gusta y reportes
- Cursos con módulos, video (YouTube o Vimeo), lecciones en Markdown, cuestionarios y certificado verificable
- Máscaras Kairu: 8 logros que se ven bloqueados, con su avance, hasta desbloquearlos (no aparecen en marca blanca)
- XP, 9 niveles, rachas (entrar a la comunidad cuenta), insignias y ranking de 7 días, 30 días e histórico
- Cursos que se desbloquean por nivel o por plan
- Calendario con confirmación de asistencia
- Evaluaciones con tiempo límite e intentos, y "Mis notas" con el promedio de cada curso
- Directorio de miembros, perfiles y notificaciones
- Tema claro y oscuro, y navegación inferior en el teléfono

**Para el dueño y su equipo**

- Resumen con indicadores y tareas pendientes
- Miembros: aprobar, suspender, quitar, cambiar rol, ajustar XP y entregar insignias
- Invitaciones por enlace y roles con jerarquía
- Editor de cursos, lecciones y cuestionarios
- Evaluaciones tipo Moodle: alternativas, selección múltiple, verdadero o falso, respuesta corta, desarrollo y tareas con entrega
- Escalas de notas por país o propias (1,0–7,0 con exigencia, 0–10, 0–20, porcentaje, letras o conceptos), ponderaciones y libro de notas exportable a CSV
- Gamificación configurable: puntos, tope diario, niveles e insignias
- Planes con activación manual de suscripciones
- Moderación de reportes y registro de actividad
- Marca, acceso, categorías, transferencia y eliminación de la comunidad
- Pixel de Meta con API de Conversiones, solo en la página pública y con consentimiento

**Para instituciones**

- Tipos de organización: creador, instituto, universidad, empresa y sin fines de lucro
- Sello de verificación, otorgado por el Platform Owner
- Marca blanca con nombre, logo y dominio propio, sujeta a aprobación
- API con claves por comunidad para conectar sistemas externos

**Para el Platform Owner**

- Panel global en `/platform`, invisible para el resto (responde 404)
- Aprobar, rechazar y revocar marcas blancas
- Verificar y suspender comunidades, y suspender usuarios

## Pendiente

- **Pasarela de pago.** Hoy no se cobra dinero: el miembro solicita un plan y el dueño lo activa a mano. El contrato y los pasos de integración están en [`src/lib/payments/gateway.ts`](src/lib/payments/gateway.ts). El webhook `/api/webhooks/mercadopago` responde 501 hasta entonces. Las tablas `Payment`, `LedgerEntry`, `WebhookEvent` y `PaymentConfig` ya existen.
- **Subida de archivos.** Logos, portadas y fotos se configuran con una URL `https`.
- **Verificación de correo.** Las cuentas se crean sin confirmar el correo.
- **Correo con Brevo por SMTP y verificación en 2 pasos.** Esperan a tener dominio propio.
- **Mensajes directos.**

## Desarrollo local

Necesitas Node 24 y una base PostgreSQL.

```bash
npm install
```

```bash
cp .env.example .env
```

Edita `DATABASE_URL` en `.env`, y luego:

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

El seed crea la comunidad demo `/community/circulo-de-diseno`. Las cuentas `plataforma@koruhub.test`, `dueno@koruhub.test`, `ayudante@koruhub.test` y `miembro@koruhub.test` usan la contraseña `koru-demo-1234`. Nunca ejecutes el seed en producción.

```bash
npm run test
```

## Desplegar en Vercel

1. Sube el repositorio a GitHub e impórtalo en Vercel.
2. Crea una base PostgreSQL, por ejemplo Neon desde el Marketplace de Vercel.
3. Configura las variables de entorno:

| Variable | Obligatoria | Uso |
|---|---|---|
| `DATABASE_URL` | Sí | Conexión con pooler, usada por la app |
| `DIRECT_URL` | Sí, si usas pooler | Conexión directa, usada por las migraciones |
| `APP_URL` | Recomendada | URL pública, usada en invitaciones y certificados |
| `ENCRYPTION_KEY` | Recomendada | Cifra el token del Pixel de cada comunidad. Sin ella, solo se guarda el ID |
| `META_PIXEL_ID` | Opcional | Pixel propio de Koru Hub en las páginas de la plataforma |
| `META_CAPI_TOKEN` | Opcional | Token de la API de Conversiones para ese Pixel |
| `RESEND_API_KEY` | Opcional | Envía correos de invitación y recuperación |
| `EMAIL_FROM` | Opcional | Remitente de los correos |

4. Despliega. `vercel.json` ejecuta `prisma migrate deploy` antes del build, y `postinstall` genera el cliente de Prisma.

**Sin `RESEND_API_KEY`** las invitaciones muestran el enlace para copiarlo, pero **recuperar contraseña no llega a nadie**: el enlace solo queda en los logs. Configúrala antes de abrir la plataforma a clientes.

**Previews:** las migraciones corren en cada despliegue. Usa una base o rama distinta para Preview, para que un cambio en revisión no toque la base de producción.

## Platform Owner

El rol se asigna solo por SQL, y la base admite una única cuenta con él. Después de desplegar y registrarte, ejecuta en el SQL Editor de Neon:

```sql
UPDATE "User"
SET "platformRole" = 'PLATFORM_OWNER'
WHERE email = 'tu-correo@ejemplo.com';
```

Para traspasar el rol, primero devuelve la cuenta actual a `USER`.

## Marca blanca con dominio propio

Aprobar la solicitud en `/platform/white-label` activa la marca. Para que el dominio funcione, además hay que agregarlo en Vercel, en **Settings → Domains**, y crear el registro DNS que Vercel indique. Después, la raíz de ese dominio abre la comunidad.

Los enlaces de invitación usan siempre `APP_URL`.

## API pública

- Documentación: `/docs`
- Especificación OpenAPI: `/api/v1/openapi.json`

`src/lib/api/spec.ts` es la fuente única: de ahí salen la referencia y el OpenAPI. Para agregar un endpoint, añádelo ahí y crea su ruta en `app/api/v1`. Un test falla si falta la ruta.

## Pixel de Meta

Cada dueño conecta su Pixel en **Administrar → Pixel de Meta**. Se mide `PageView` y `ViewContent` en la página pública, y `CompleteRegistration`, `Lead` e `InitiateCheckout` desde el servidor. `Purchase` queda listo para el webhook de pagos (ver `src/lib/payments/gateway.ts`).

- Nada se carga ni se envía hasta que la persona acepta el aviso de medición.
- El Pixel nunca se carga en el área de miembros ni en el panel, y no sigue la navegación interna.
- El navegador y el servidor comparten el `event_id`, así Meta no cuenta dos veces.
- El correo y el id de usuario viajan con SHA-256. El token se guarda cifrado con `ENCRYPTION_KEY`.
- El Pixel de la plataforma no se carga en dominios de marca blanca.

## Arquitectura

- `app/`: rutas. `community/[slug]/(member)` es el área de miembros y `community/[slug]/admin` el panel.
- `src/actions/`: Server Actions. Toda mutación empieza con un guard.
- `src/lib/auth/guards.ts`: único punto de entrada al contexto de una comunidad.
- `src/lib/auth/permissions.ts`: roles, permisos y jerarquía.
- `src/lib/gamification/`: niveles, rachas y premios idempotentes de XP.
- `src/lib/access.ts`: combina rol, nivel y plan para decidir el acceso a un curso.

Reglas que conviene mantener:

- Toda consulta de contenido filtra por `communityId`. Las claves foráneas compuestas lo refuerzan en la base.
- Comunidades y usuarios no se eliminan físicamente. Pagos, ledger y auditoría usan `Restrict`.
- Cada premio de XP tiene un `sourceKey` único, así que una acción no suma dos veces.
- `correctIndex` nunca se selecciona en consultas que llegan al cliente.
- En la API, el tenant sale siempre de la clave, nunca de la petición.
- Cambiar la marca o el dominio de una marca blanca aprobada la devuelve a revisión.
- El acceso de pago solo debe activarse desde un webhook verificado, nunca desde el redirect del navegador.

Este proyecto toma ideas de producto de Moodle, block_xp, Discourse, LearnHouse, doodle y Roost, pero no contiene código de ellos.

## Evaluaciones y escalas de notas

- Cada curso tiene cuestionarios y tareas, con ponderación, apertura, cierre, tiempo límite e intentos. Cuenta el mejor intento.
- Las preguntas de desarrollo y las tareas las corrige un docente o ayudante; el resto se corrige solo y el docente puede ajustar cualquier puntaje.
- Una escala numérica convierte el porcentaje de logro en nota con una exigencia: con 1,0–7,0 y 60 %, el 60 % de logro es un 4,0. También hay escalas por tramos (letras o conceptos).
- La nota se calcula siempre desde el porcentaje con la escala vigente: si cambias la exigencia, el libro de notas del curso se recalcula al instante.
- La nota final es el promedio ponderado de notas (no de porcentajes) en escalas numéricas, y de porcentajes en escalas por tramos.
- Las respuestas correctas nunca llegan al navegador mientras se rinde, y solo se muestran cuando el estudiante ya no tiene intentos.
