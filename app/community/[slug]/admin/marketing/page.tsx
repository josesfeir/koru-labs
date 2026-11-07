import type { Metadata } from "next";

import { removeMetaPixel, saveMetaPixel, testMetaPixel } from "@/src/actions/admin-marketing";
import { ActionForm } from "@/src/components/action-form";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { canEncrypt } from "@/src/lib/crypto";
import { prisma } from "@/src/lib/db";
import { timeAgo } from "@/src/lib/format";

export const metadata: Metadata = { title: "Pixel de Meta" };

const measured = [
  ["Visita", "PageView", "Alguien abre la página pública de la comunidad."],
  ["Interés", "ViewContent", "La misma visita, con el nombre de la comunidad."],
  ["Registro", "CompleteRegistration", "Alguien crea su cuenta desde tu comunidad."],
  ["Solicitud", "Lead", "Alguien se une o pide unirse."],
  ["Inicio de pago", "InitiateCheckout", "Alguien solicita un plan, con su precio."],
  ["Compra", "Purchase", "Llegará con los pagos en línea."],
] as const;

export default async function MarketingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community } = await requirePagePermission(slug, "marketing.manage");
  const config = await prisma.metaPixelConfig.findUnique({ where: { communityId: community.id } });
  const encryptionReady = canEncrypt();

  return (
    <div className="stack stack--wide">
      <PageHeading
        title="Pixel de Meta"
        description="Mide qué anuncios de Facebook e Instagram traen visitas, registros y solicitudes a tu comunidad."
      />

      {config && (
        <section className="panel stack">
          <h2>Estado</h2>
          <p className="row">
            <span className={config.enabled ? "tag tag--ok" : "tag"}>{config.enabled ? "Activo" : "Pausado"}</span>
            <span className={config.accessTokenEnc ? "tag tag--ok" : "tag tag--copper"}>
              {config.accessTokenEnc ? "API de Conversiones conectada" : "Solo navegador"}
            </span>
            {config.testEventCode && <span className="tag tag--copper">Modo prueba</span>}
          </p>
          <p className="small muted">
            {config.lastEventAt ? `Último evento aceptado por Meta ${timeAgo(config.lastEventAt)}.` : "Meta todavía no acepta ningún evento del servidor."}
          </p>
          {config.lastError && <p className="notice notice--error">Último error de Meta: {config.lastError}</p>}
          {config.accessTokenEnc && config.enabled && (
            <ActionForm action={testMetaPixel} fields={{ slug }}>
              <SubmitButton small variant="quiet">Enviar evento de prueba</SubmitButton>
            </ActionForm>
          )}
        </section>
      )}

      <section className="panel">
        <h2 style={{ marginBottom: 12 }}>{config ? "Configuración" : "Conectar Pixel"}</h2>
        <ActionForm action={saveMetaPixel} fields={{ slug }} className="form-grid">
          <Field label="ID del Pixel" hint="Administrador de eventos → tu conjunto de datos → Configuración.">
            <input name="pixelId" inputMode="numeric" required pattern="[0-9]{6,20}" defaultValue={config?.pixelId ?? ""} />
          </Field>
          <Field
            label="Token de la API de Conversiones"
            hint={
              !encryptionReady
                ? "No disponible: falta configurar el cifrado de la plataforma."
                : config?.accessTokenEnc
                  ? "Guardado. Déjalo vacío para conservarlo, o pega uno nuevo para reemplazarlo."
                  : "En la misma Configuración, en API de Conversiones → Generar token de acceso."
            }
          >
            <input name="accessToken" type="password" autoComplete="off" maxLength={1000} disabled={!encryptionReady} />
          </Field>
          <Field label="Código de prueba (opcional)" hint="Envía los eventos a Probar eventos. Bórralo al terminar.">
            <input name="testEventCode" maxLength={40} defaultValue={config?.testEventCode ?? ""} />
          </Field>
          <label className="check span-2">
            <input type="checkbox" name="enabled" defaultChecked={config?.enabled ?? true} />
            Pixel activo
          </label>
          <div className="span-2"><SubmitButton>Guardar</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="panel stack">
        <h2>Qué se mide</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Momento</th><th>Evento en Meta</th><th>Cuándo ocurre</th></tr></thead>
            <tbody>
              {measured.map(([label, name, when]) => (
                <tr key={name}><td>{label}</td><td><code>{name}</code></td><td className="small muted">{when}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">
          El Pixel solo funciona en la página pública de tu comunidad y nunca dentro de cursos, publicaciones o mensajes.
          Se activa únicamente si la persona acepta la medición. Los correos se envían a Meta con hash, nunca en texto legible.
          Sin el token de la API de Conversiones solo se miden las visitas.
        </p>
        <p className="small muted">
          Al usar el Pixel, tú respondes por tus campañas y por avisar a tu audiencia cómo mides. Si usas un dominio propio, verifícalo en Meta Business.
        </p>
      </section>

      {config && (
        <ActionForm action={removeMetaPixel} fields={{ slug }} confirm="¿Desconectar el Pixel? Se borrará el token guardado.">
          <SubmitButton small variant="quiet">Desconectar Pixel</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
