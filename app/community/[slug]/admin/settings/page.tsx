import { Trash2 } from "lucide-react";
import type { Metadata } from "next";

import { deleteCommunity, transferCommunity } from "@/src/actions/admin-members";
import { createCategory, deleteCategory, updateCommunity } from "@/src/actions/admin-settings";
import { ActionForm } from "@/src/components/action-form";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { prisma } from "@/src/lib/db";
import { organizationLabels, organizationTypes, paymentsEnabled } from "@/src/lib/organization";

export const metadata: Metadata = { title: "Ajustes" };

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community, member } = await requirePagePermission(slug, "community.update");
  const isOwner = can(member.role, "community.transfer");
  const [categories, successors] = await Promise.all([
    prisma.category.findMany({
      where: { communityId: community.id },
      include: { _count: { select: { posts: true } } },
      orderBy: { position: "asc" },
    }),
    isOwner
      ? prisma.communityMember.findMany({
          where: { communityId: community.id, status: "ACTIVE", role: { not: "OWNER" } },
          include: { user: { select: { name: true } } },
          orderBy: { role: "asc" },
          take: 100,
        })
      : [],
  ]);

  return (
    <div className="stack stack--wide">
      <PageHeading title="Ajustes" description="Marca, acceso y reglas de tu comunidad." />
      <section className="panel">
        <ActionForm action={updateCommunity} fields={{ slug }} className="form-grid">
          <Field label="Nombre"><input name="name" defaultValue={community.name} required /></Field>
          <Field label="Frase corta"><input name="tagline" defaultValue={community.tagline ?? ""} maxLength={120} /></Field>
          <div className="span-2">
            <Field label="Descripción" hint="Admite Markdown. Se muestra en la página pública.">
              <textarea name="description" defaultValue={community.description ?? ""} />
            </Field>
          </div>
          <div className="span-2">
            <Field label="Reglas"><textarea name="rules" defaultValue={community.rules ?? ""} /></Field>
          </div>
          <Field label="Logo (URL)"><input name="logoUrl" type="url" defaultValue={community.logoUrl ?? ""} /></Field>
          <Field label="Portada (URL)"><input name="coverUrl" type="url" defaultValue={community.coverUrl ?? ""} /></Field>
          <Field label="Color de la comunidad"><input name="accentColor" type="color" defaultValue={community.accentColor} /></Field>
          <Field label="Visibilidad">
            <select name="visibility" defaultValue={community.visibility}>
              <option value="PUBLIC">Pública: aparece en Descubrir</option>
              <option value="PRIVATE">Privada: solo con el enlace</option>
            </select>
          </Field>
          <Field
            label="Cómo se entra"
            hint={paymentsEnabled(community.organizationType)
              ? "Si eliges De pago, solo el equipo y quienes tengan un plan activo podrán entrar."
              : "Las instituciones no cobran acceso: sus estudiantes entran por invitación o aprobación."}
          >
            <select name="joinPolicy" defaultValue={community.joinPolicy}>
              <option value="OPEN">Abierta</option>
              <option value="APPROVAL">Con aprobación</option>
              {paymentsEnabled(community.organizationType) && <option value="PAID">De pago</option>}
            </select>
          </Field>
          <Field label="Tipo de organización" hint="Cambiarlo, o cambiar el nombre legal, quita la verificación.">
            <select name="organizationType" defaultValue={community.organizationType}>
              {organizationTypes.map((type) => (
                <option key={type} value={type}>{organizationLabels[type]}</option>
              ))}
            </select>
          </Field>
          <Field label="Nombre legal"><input name="legalName" defaultValue={community.legalName ?? ""} maxLength={120} /></Field>
          <Field label="Sitio web"><input name="website" type="url" defaultValue={community.website ?? ""} /></Field>
          <Field label="Moneda"><input name="currency" defaultValue={community.currency} maxLength={3} required /></Field>
          <Field label="Zona horaria"><input name="timezone" defaultValue={community.timezone} required /></Field>
          <div className="span-2"><SubmitButton>Guardar cambios</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="panel">
        <h2 style={{ marginBottom: 10 }}>Categorías del muro</h2>
        {categories.map((category) => (
          <div className="task-row" key={category.id}>
            <span>
              {category.name} <span className="small muted">· {category._count.posts} publicaciones{category.staffOnly && " · solo equipo"}</span>
            </span>
            {categories.length > 1 && (
              <ActionForm action={deleteCategory} fields={{ slug, categoryId: category.id }} confirm={`¿Eliminar ${category.name}? Sus publicaciones pasarán a otra categoría.`} quiet>
                <button className="icon-button" type="submit" aria-label={`Eliminar ${category.name}`}><Trash2 size={16} aria-hidden /></button>
              </ActionForm>
            )}
          </div>
        ))}
        <ActionForm action={createCategory} fields={{ slug }} className="row" resetOnSuccess quiet>
          <input name="name" placeholder="Categoría nueva" aria-label="Categoría nueva" required style={{ flex: 1, minWidth: 160 }} />
          <label className="check small"><input type="checkbox" name="staffOnly" /> Solo equipo</label>
          <SubmitButton small variant="quiet">Agregar</SubmitButton>
        </ActionForm>
      </section>

      {isOwner && (
        <section className="panel danger-zone stack">
          <h2>Zona delicada</h2>
          <ActionForm action={transferCommunity} fields={{ slug }} className="form-grid" confirm="Dejarás de ser dueño y pasarás a administrador. ¿Continuar?">
            <Field label="Transferir la comunidad a">
              <select name="memberId" defaultValue="">
                <option value="" disabled>Elegir persona</option>
                {successors.map((person) => <option key={person.id} value={person.id}>{person.user.name}</option>)}
              </select>
            </Field>
            <Field label="Tu contraseña"><input name="password" type="password" autoComplete="current-password" required /></Field>
            <div className="span-2"><SubmitButton variant="quiet">Transferir propiedad</SubmitButton></div>
          </ActionForm>
          <ActionForm action={deleteCommunity} fields={{ slug }} className="form-grid" confirm="La comunidad dejará de estar disponible para todos. ¿Continuar?">
            <Field label={`Escribe ${community.slug} para confirmar`}><input name="confirm" required /></Field>
            <Field label="Tu contraseña"><input name="password" type="password" autoComplete="current-password" required /></Field>
            <div className="span-2"><SubmitButton variant="danger">Eliminar comunidad</SubmitButton></div>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
