import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { login } from "@/src/actions/auth";
import { ActionForm } from "@/src/components/action-form";
import { BrandMark } from "@/src/components/brand";
import { PlatformPixel } from "@/src/components/pixels";
import { Field, SubmitButton } from "@/src/components/ui";
import { getCurrentUser } from "@/src/lib/auth/session";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark />
        <h1>Hola de nuevo</h1>
        <p>Entra para seguir con tu comunidad.</p>
        {reset && <p className="notice notice--ok" style={{ marginBottom: 14 }}>Contraseña actualizada. Ya puedes entrar.</p>}
        <ActionForm action={login} fields={next ? { next } : undefined} className="stack">
          <Field label="Correo">
            <input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field label="Contraseña">
            <input name="password" type="password" autoComplete="current-password" required />
          </Field>
          <SubmitButton>Entrar</SubmitButton>
        </ActionForm>
        <div className="auth-links">
          <Link className="link" href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}>Crear cuenta</Link>
          <Link className="link" href="/forgot">Olvidé mi contraseña</Link>
        </div>
      </div>
      <PlatformPixel path="/login" />
    </main>
  );
}
