import type { Metadata } from "next";
import Link from "next/link";

import { requestPasswordReset } from "@/src/actions/auth";
import { ActionForm } from "@/src/components/action-form";
import { BrandMark } from "@/src/components/brand";
import { Field, SubmitButton } from "@/src/components/ui";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function ForgotPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark />
        <h1>Recupera tu contraseña</h1>
        <p>Escribe tu correo y te enviaremos un enlace.</p>
        <ActionForm action={requestPasswordReset} className="stack">
          <Field label="Correo">
            <input name="email" type="email" autoComplete="email" required />
          </Field>
          <SubmitButton>Enviar enlace</SubmitButton>
        </ActionForm>
        <div className="auth-links">
          <Link className="link" href="/login">Volver a entrar</Link>
        </div>
      </div>
    </main>
  );
}
