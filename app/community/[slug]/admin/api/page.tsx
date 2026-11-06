import type { Metadata } from "next";
import Link from "next/link";

import { createApiKey, revokeApiKey } from "@/src/actions/admin-integrations";
import { ActionForm } from "@/src/components/action-form";
import { EmptyState, Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { prisma } from "@/src/lib/db";
import { timeAgo } from "@/src/lib/format";

export const metadata: Metadata = { title: "API" };

export default async function ApiKeysPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community } = await requirePagePermission(slug, "api.manage");
  const keys = await prisma.apiKey.findMany({
    where: { communityId: community.id, revokedAt: null },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="stack stack--wide">
      <PageHeading title="API" description="Conecta tu comunidad con otros sistemas.">
        <Link className="button button--quiet" href="/docs/api">Ver documentación</Link>
      </PageHeading>
      <section className="panel">
        <h2 style={{ marginBottom: 12 }}>Clave nueva</h2>
        <ActionForm action={createApiKey} fields={{ slug }} className="form-grid" resetOnSuccess>
          <Field label="Nombre" hint="Para recordar dónde la usas.">
            <input name="name" required maxLength={60} />
          </Field>
          <Field label="Permiso">
            <select name="scope" defaultValue="READ">
              <option value="READ">Solo lectura</option>
              <option value="WRITE">Lectura y escritura</option>
            </select>
          </Field>
          <div className="span-2"><SubmitButton>Crear clave</SubmitButton></div>
        </ActionForm>
      </section>
      <section className="panel panel--flush">
        {keys.length === 0 ? (
          <EmptyState title="Aún no hay claves de API" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Nombre</th><th>Clave</th><th>Permiso</th><th>Último uso</th><th>Acciones</th></tr></thead>
              <tbody>
                {keys.map((key) => (
                  <tr key={key.id}>
                    <td>{key.name}</td>
                    <td><code>{key.prefix}…</code></td>
                    <td>{key.scope === "WRITE" ? "Lectura y escritura" : "Solo lectura"}</td>
                    <td className="small muted">{key.lastUsedAt ? timeAgo(key.lastUsedAt) : "Nunca"}</td>
                    <td>
                      <ActionForm action={revokeApiKey} fields={{ slug, keyId: key.id }} confirm={`¿Revocar ${key.name}? Las integraciones que la usen dejarán de funcionar.`} quiet>
                        <SubmitButton small variant="quiet">Revocar</SubmitButton>
                      </ActionForm>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
