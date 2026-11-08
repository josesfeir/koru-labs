import { ArrowLeft, Building2, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { createCommunity } from "@/src/actions/community";
import { ActionForm } from "@/src/components/action-form";
import { SiteHeader } from "@/src/components/site-header";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requireUser } from "@/src/lib/auth/session";
import { countries } from "@/src/lib/countries";
import { institutionTypes, organizationLabels } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Crear comunidad" };

type Kind = "creator" | "institution";

function KindChoice() {
  return (
    <div className="choice-cards choice-cards--large">
      <Link className="choice-card" href="/new?type=creator">
        <Sparkles aria-hidden />
        <span>
          <strong>Entrar como creador</strong>
          <small>Para quien enseña lo que sabe y quiere vivir de su comunidad.</small>
          <ul>
            <li>Planes de pago y cursos premium</li>
            <li>Gamificación y ranking</li>
            <li>Evaluaciones con tu propia escala</li>
          </ul>
        </span>
      </Link>
      <Link className="choice-card" href="/new?type=institution">
        <Building2 aria-hidden />
        <span>
          <strong>Entrar como institución</strong>
          <small>Universidades, institutos y empresas que forman a su gente.</small>
          <ul>
            <li>Acceso por invitación o aprobación, sin cobros</li>
            <li>Evaluaciones, ponderaciones y libro de notas</li>
            <li>Sello de verificación y marca blanca</li>
          </ul>
        </span>
      </Link>
    </div>
  );
}

export default async function NewCommunityPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const user = await requireUser("/new");
  const { type } = await searchParams;
  const fromAccount: Kind | undefined =
    user.accountType === "CREATOR" ? "creator" : user.accountType === "INSTITUTION" ? "institution" : undefined;
  const kind: Kind | undefined = type === "creator" || type === "institution" ? type : fromAccount;

  if (!kind) {
    return (
      <>
        <SiteHeader />
        <main className="page page--narrow">
          <PageHeading title="Crea tu comunidad" description="Elige cómo quieres entrar. Define qué herramientas verás y si puedes cobrar." />
          <KindChoice />
        </main>
      </>
    );
  }

  const institution = kind === "institution";
  return (
    <>
      <SiteHeader />
      <main className="page page--narrow">
        <Link className="meta-button" href={institution ? "/new?type=creator" : "/new?type=institution"} style={{ marginBottom: 10 }}>
          <ArrowLeft size={16} aria-hidden /> {institution ? "Prefiero entrar como creador" : "Prefiero entrar como institución"}
        </Link>
        <PageHeading
          title={institution ? "Crea el espacio de tu institución" : "Crea tu comunidad"}
          description={
            institution
              ? "Tus estudiantes entran por invitación o con tu aprobación. Puedes cambiar todo después."
              : "Puedes cambiar todo esto después. Dejaremos listas las categorías, los niveles y las insignias."
          }
        />
        <div className="panel">
          <ActionForm action={createCommunity} fields={{ kind }} className="stack">
            <Field label={institution ? "Nombre del espacio" : "Nombre de la comunidad"} hint={institution ? "Por ejemplo: Facultad de Ingeniería — Pregrado." : undefined}>
              <input name="name" required minLength={3} maxLength={60} />
            </Field>
            <Field label="Frase corta" hint={institution ? "Para quién es este espacio, en una línea." : "Cuenta en una línea para quién es tu comunidad."}>
              <input name="tagline" maxLength={120} />
            </Field>
            {institution && (
              <>
                <Field label="Tipo de institución" hint="Las instituciones pueden obtener el sello de verificación.">
                  <select name="organizationType" defaultValue="UNIVERSITY">
                    {institutionTypes.map((option) => (
                      <option key={option} value={option}>{organizationLabels[option]}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Nombre legal" hint="Razón social. Se usa para verificar la institución.">
                  <input name="legalName" required minLength={2} maxLength={120} />
                </Field>
                <Field label="Sitio web (opcional)">
                  <input name="website" type="url" placeholder="https://" />
                </Field>
              </>
            )}
            <Field label="País" hint="Define la moneda, la zona horaria y la escala de notas inicial.">
              <select name="countryCode" defaultValue="CL">
                {countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
              </select>
            </Field>
            <Field label="¿Quién puede encontrarla?">
              <select name="visibility" defaultValue={institution ? "PRIVATE" : "PUBLIC"}>
                <option value="PUBLIC">Pública: aparece en Descubrir</option>
                <option value="PRIVATE">Privada: solo con el enlace</option>
              </select>
            </Field>
            <Field label="¿Cómo se entra?">
              <select name="joinPolicy" defaultValue={institution ? "APPROVAL" : "OPEN"}>
                <option value="OPEN">Abierta: cualquiera se une al instante</option>
                <option value="APPROVAL">Con aprobación: tú revisas cada solicitud</option>
                {!institution && <option value="PAID">De pago: se entra con un plan</option>}
              </select>
            </Field>
            <div><SubmitButton>{institution ? "Crear espacio" : "Crear comunidad"}</SubmitButton></div>
          </ActionForm>
        </div>
      </main>
    </>
  );
}
