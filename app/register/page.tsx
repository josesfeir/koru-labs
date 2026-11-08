import { Building2, GraduationCap, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { register } from "@/src/actions/auth";
import { ActionForm } from "@/src/components/action-form";
import { BrandMark } from "@/src/components/brand";
import { PlatformPixel } from "@/src/components/pixels";
import { Field, SubmitButton } from "@/src/components/ui";
import { getCurrentUser } from "@/src/lib/auth/session";

export const metadata: Metadata = { title: "Crear cuenta" };

const profiles = [
  { value: "STUDENT", icon: GraduationCap, title: "Estudiante", text: "Vengo a aprender y unirme a comunidades." },
  { value: "CREATOR", icon: Sparkles, title: "Creador", text: "Quiero crear mi comunidad y vender mis cursos." },
  { value: "INSTITUTION", icon: Building2, title: "Institución", text: "Universidad, instituto o empresa que forma a su gente." },
] as const;

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(next ?? "/dashboard");
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark />
        <h1>Crea tu cuenta</h1>
        <p>Una sola cuenta para todas tus comunidades.</p>
        <ActionForm action={register} fields={next ? { next } : undefined} className="stack">
          {!next && (
            <fieldset className="choice-cards">
              <legend className="field__label">¿Cómo vas a usar Koru Hub?</legend>
              {profiles.map((profile) => (
                <label className="choice-card" key={profile.value}>
                  <input type="radio" name="accountType" value={profile.value} defaultChecked={profile.value === "STUDENT"} />
                  <profile.icon size={20} aria-hidden />
                  <span>
                    <strong>{profile.title}</strong>
                    <small>{profile.text}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <Field label="Nombre">
            <input name="name" autoComplete="name" required minLength={2} maxLength={80} />
          </Field>
          <Field label="Correo">
            <input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field label="Contraseña" hint="Al menos 10 caracteres.">
            <input name="password" type="password" autoComplete="new-password" required minLength={10} />
          </Field>
          <SubmitButton>Crear cuenta</SubmitButton>
        </ActionForm>
        <div className="auth-links">
          <Link className="link" href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Ya tengo cuenta</Link>
        </div>
      </div>
      <PlatformPixel path="/register" />
    </main>
  );
}
