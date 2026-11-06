import type { Metadata } from "next";

import { requestWhiteLabel } from "@/src/actions/admin-integrations";
import { ActionForm } from "@/src/components/action-form";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { whiteLabelStatusLabels } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Marca blanca" };

export default async function WhiteLabelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community } = await requirePagePermission(slug, "whitelabel.manage");
  const config = community.whiteLabel;

  return (
    <div className="stack stack--wide">
      <PageHeading
        title="Marca blanca"
        description="Presenta la plataforma con tu propia marca y, si quieres, en tu dominio. Cada solicitud requiere aprobación."
      />

      {config && (
        <section className="panel stack stack--tight">
          <div className="row row--between">
            <h2>{config.brandName}</h2>
            <span className={`tag${config.status === "APPROVED" ? " tag--ok" : " tag--copper"}`}>
              {whiteLabelStatusLabels[config.status]}
            </span>
          </div>
          {config.customDomain && <p className="small muted">Dominio: {config.customDomain}</p>}
          {config.reviewNote && <p className="notice notice--info">{config.reviewNote}</p>}
          {config.status === "APPROVED" && config.customDomain && (
            <p className="small muted">
              Para activarlo, apunta un registro DNS de {config.customDomain} a la plataforma. El equipo de Koru Hub agregará el dominio y te confirmará cuando esté listo.
            </p>
          )}
        </section>
      )}

      <section className="panel">
        <h2 style={{ marginBottom: 4 }}>{config ? "Actualizar solicitud" : "Solicitar marca blanca"}</h2>
        {config?.status === "APPROVED" && (
          <p className="notice notice--info" style={{ margin: "10px 0" }}>
            Si cambias estos datos, la marca blanca volverá a revisión y dejará de mostrarse hasta que se apruebe de nuevo.
          </p>
        )}
        <ActionForm action={requestWhiteLabel} fields={{ slug }} className="form-grid">
          <Field label="Nombre de tu marca">
            <input name="brandName" defaultValue={config?.brandName ?? community.name} required maxLength={60} />
          </Field>
          <Field label="Dominio propio (opcional)" hint="Por ejemplo, aula.tuinstituto.cl.">
            <input name="customDomain" defaultValue={config?.customDomain ?? ""} maxLength={253} />
          </Field>
          <Field label="Correo de soporte (opcional)">
            <input name="supportEmail" type="email" defaultValue={config?.supportEmail ?? ""} />
          </Field>
          <div className="span-2">
            <Field label="Cuéntanos sobre tu organización">
              <textarea name="message" defaultValue={config?.message ?? ""} maxLength={1000} />
            </Field>
          </div>
          <p className="small muted span-2">El logo y el color son los de Ajustes.</p>
          <div className="span-2"><SubmitButton>Enviar solicitud</SubmitButton></div>
        </ActionForm>
      </section>
    </div>
  );
}
