import type { Metadata } from "next";

import { createCommunity } from "@/src/actions/community";
import { ActionForm } from "@/src/components/action-form";
import { SiteHeader } from "@/src/components/site-header";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requireUser } from "@/src/lib/auth/session";

export const metadata: Metadata = { title: "Crear comunidad" };

export default async function NewCommunityPage() {
  await requireUser("/new");
  return (
    <>
      <SiteHeader />
      <main className="page page--narrow">
        <PageHeading title="Crea tu comunidad" description="Puedes cambiar todo esto después. Dejaremos listas las categorías, los niveles y las insignias." />
        <div className="panel">
          <ActionForm action={createCommunity} className="stack">
            <Field label="Nombre de la comunidad">
              <input name="name" required minLength={3} maxLength={60} />
            </Field>
            <Field label="Frase corta" hint="Cuenta en una línea para quién es tu comunidad.">
              <input name="tagline" maxLength={120} />
            </Field>
            <Field label="¿Quién puede encontrarla?">
              <select name="visibility" defaultValue="PUBLIC">
                <option value="PUBLIC">Pública: aparece en Descubrir</option>
                <option value="PRIVATE">Privada: solo con el enlace</option>
              </select>
            </Field>
            <Field label="¿Cómo se entra?">
              <select name="joinPolicy" defaultValue="OPEN">
                <option value="OPEN">Abierta: cualquiera se une al instante</option>
                <option value="APPROVAL">Con aprobación: tú revisas cada solicitud</option>
                <option value="PAID">De pago: se entra con un plan</option>
              </select>
            </Field>
            <div><SubmitButton>Crear comunidad</SubmitButton></div>
          </ActionForm>
        </div>
      </main>
    </>
  );
}
