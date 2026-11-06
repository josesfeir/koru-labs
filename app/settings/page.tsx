import type { Metadata } from "next";

import { changePassword, updateProfile } from "@/src/actions/auth";
import { ActionForm } from "@/src/components/action-form";
import { SiteHeader } from "@/src/components/site-header";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requireUser } from "@/src/lib/auth/session";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  return (
    <>
      <SiteHeader />
      <main className="page page--narrow stack stack--wide">
        <PageHeading title="Mi cuenta" description={user.email} />
        <section className="panel">
          <h2 style={{ marginBottom: 14 }}>Perfil</h2>
          <ActionForm action={updateProfile} className="stack">
            <Field label="Nombre">
              <input name="name" defaultValue={user.name} required />
            </Field>
            <Field label="Bio">
              <textarea name="bio" defaultValue={user.bio ?? ""} maxLength={280} />
            </Field>
            <Field label="Foto de perfil (URL)" hint="Pega el enlace https de una imagen.">
              <input name="image" type="url" defaultValue={user.image ?? ""} />
            </Field>
            <div><SubmitButton>Guardar perfil</SubmitButton></div>
          </ActionForm>
        </section>
        <section className="panel">
          <h2 style={{ marginBottom: 14 }}>Contraseña</h2>
          <ActionForm action={changePassword} className="stack" resetOnSuccess>
            <Field label="Contraseña actual">
              <input name="current" type="password" autoComplete="current-password" required />
            </Field>
            <Field label="Contraseña nueva" hint="Al menos 10 caracteres.">
              <input name="password" type="password" autoComplete="new-password" required minLength={10} />
            </Field>
            <div><SubmitButton variant="quiet">Cambiar contraseña</SubmitButton></div>
          </ActionForm>
        </section>
      </main>
    </>
  );
}
