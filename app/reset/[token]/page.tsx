import type { Metadata } from "next";

import { resetPassword } from "@/src/actions/auth";
import { ActionForm } from "@/src/components/action-form";
import { BrandMark } from "@/src/components/brand";
import { Field, SubmitButton } from "@/src/components/ui";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark />
        <h1>Crea una contraseña nueva</h1>
        <p>Al guardarla cerraremos tus sesiones abiertas.</p>
        <ActionForm action={resetPassword} fields={{ token }} className="stack">
          <Field label="Contraseña nueva" hint="Al menos 10 caracteres.">
            <input name="password" type="password" autoComplete="new-password" required minLength={10} />
          </Field>
          <SubmitButton>Guardar contraseña</SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}
