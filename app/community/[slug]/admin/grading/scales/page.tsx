import { ArrowLeft, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { createScale, deleteScale, setDefaultScale } from "@/src/actions/grading";
import { ActionForm } from "@/src/components/action-form";
import { ScaleEditor } from "@/src/components/grading/scale-editor";
import { Field, PageHeading, SubmitButton } from "@/src/components/ui";
import { requirePagePermission } from "@/src/lib/auth/guards";
import { countryByCode } from "@/src/lib/countries";
import { prisma } from "@/src/lib/db";
import { presetKeys, scalePresets, toScale } from "@/src/lib/grading/scale";

export const metadata: Metadata = { title: "Escalas de notas" };

export default async function ScalesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { community } = await requirePagePermission(slug, "grades.manage");
  const scales = await prisma.gradingScale.findMany({
    where: { communityId: community.id },
    include: { _count: { select: { courses: true } } },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
  const country = countryByCode(community.countryCode);
  const suggested = presetKeys.includes(community.countryCode as never) ? community.countryCode : "PERCENT";

  return (
    <>
      <Link className="meta-button" href={`/community/${slug}/admin/grading`} style={{ marginBottom: 10 }}>
        <ArrowLeft size={16} aria-hidden /> Evaluaciones
      </Link>
      <PageHeading
        title="Escalas de notas"
        description="Cada país y cada institución califica distinto. Define la escala de tu reglamento; cada curso puede usar la suya."
      />

      <section className="panel" style={{ marginBottom: 20 }}>
        <h2 style={{ marginBottom: 4 }}>Agregar una escala</h2>
        <p className="small muted" style={{ marginBottom: 12 }}>
          Parte desde un modelo y ajústalo. {country && `Tu comunidad está en ${country.name}.`}
        </p>
        <ActionForm action={createScale} fields={{ slug }} className="row">
          <div style={{ flex: 1, minWidth: 220 }}>
            <Field label="Modelo">
              <select name="preset" defaultValue={suggested}>
                {presetKeys.map((key) => <option key={key} value={key}>{scalePresets[key].name}</option>)}
              </select>
            </Field>
          </div>
          <div style={{ alignSelf: "flex-end" }}><SubmitButton variant="quiet">Agregar escala</SubmitButton></div>
        </ActionForm>
      </section>

      {scales.length === 0 && (
        <p className="notice notice--info" style={{ marginBottom: 20 }}>
          Aún no defines una escala. Mientras tanto se usa {scalePresets[suggested as keyof typeof scalePresets]?.name ?? "la escala de porcentaje"}.
        </p>
      )}

      <div className="stack stack--wide">
        {scales.map((scale) => (
          <section className="panel" key={scale.id}>
            <div className="panel__head">
              <div className="row">
                <h2>{scale.name}</h2>
                {scale.isDefault && <span className="tag tag--copper">Predeterminada</span>}
                <span className="tag">{scale.kind === "NUMERIC" ? "Numérica" : "Por tramos"}</span>
                {scale._count.courses > 0 && <span className="tag">{scale._count.courses === 1 ? "1 curso" : `${scale._count.courses} cursos`}</span>}
              </div>
              <div className="row">
                {!scale.isDefault && (
                  <>
                    <ActionForm action={setDefaultScale} fields={{ slug, scaleId: scale.id }} quiet>
                      <SubmitButton small variant="quiet">Usar por defecto</SubmitButton>
                    </ActionForm>
                    <ActionForm action={deleteScale} fields={{ slug, scaleId: scale.id }} confirm={`¿Eliminar ${scale.name}? Los cursos que la usan pasarán a la predeterminada.`} quiet>
                      <button className="icon-button" type="submit" aria-label={`Eliminar ${scale.name}`}><Trash2 size={16} aria-hidden /></button>
                    </ActionForm>
                  </>
                )}
              </div>
            </div>
            <ScaleEditor slug={slug} scaleId={scale.id} initial={toScale(scale)} locale={community.locale} canEdit />
          </section>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>
        Las notas se calculan desde el porcentaje de logro: si cambias una escala, el libro de notas de sus cursos se recalcula al instante.
      </p>
    </>
  );
}
