"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { updateScale } from "@/src/actions/grading";
import { ActionForm } from "@/src/components/action-form";
import { Field, SubmitButton } from "@/src/components/ui";
import { gradeFromPercent, scaleProblem, type LetterBand, type Scale } from "@/src/lib/grading/scale";

const PREVIEW = [0, 20, 40, 50, 60, 70, 80, 90, 100];

type Props = { slug: string; scaleId: string; initial: Scale; locale: string; canEdit: boolean };

export function ScaleEditor({ slug, scaleId, initial, locale, canEdit }: Props) {
  const [scale, setScale] = useState<Scale>(initial);
  const set = (patch: Partial<Scale>) => setScale((current) => ({ ...current, ...patch }));
  const num = (value: string) => Number(value.replace(",", "."));
  const setBand = (index: number, patch: Partial<LetterBand>) =>
    set({ bands: scale.bands.map((band, i) => (i === index ? { ...band, ...patch } : band)) });
  const problem = scaleProblem(scale);

  return (
    <ActionForm action={updateScale} fields={{ slug, scaleId }} className="scale-editor">
      <div className="stack">
        <Field label="Nombre">
          <input name="name" value={scale.name} onChange={(event) => set({ name: event.target.value })} required maxLength={60} disabled={!canEdit} />
        </Field>
        {scale.kind === "NUMERIC" ? (
          <>
            <div className="form-grid form-grid--3">
              <Field label="Nota mínima">
                <input name="minGrade" type="number" step="any" value={scale.minGrade} onChange={(event) => set({ minGrade: num(event.target.value) })} disabled={!canEdit} />
              </Field>
              <Field label="Nota máxima">
                <input name="maxGrade" type="number" step="any" value={scale.maxGrade} onChange={(event) => set({ maxGrade: num(event.target.value) })} disabled={!canEdit} />
              </Field>
              <Field label="Aprueba con">
                <input name="passGrade" type="number" step="any" value={scale.passGrade} onChange={(event) => set({ passGrade: num(event.target.value) })} disabled={!canEdit} />
              </Field>
            </div>
            <div className="form-grid">
              <Field label="Exigencia (%)" hint="Porcentaje de logro con el que se obtiene la nota para aprobar.">
                <input name="passPercent" type="number" min={0} max={100} step="any" value={scale.passPercent} onChange={(event) => set({ passPercent: num(event.target.value) })} disabled={!canEdit} />
              </Field>
              <Field label="Decimales">
                <select name="decimals" value={scale.decimals} onChange={(event) => set({ decimals: Number(event.target.value) })} disabled={!canEdit}>
                  <option value={0}>Sin decimales</option>
                  <option value={1}>Un decimal</option>
                  <option value={2}>Dos decimales</option>
                </select>
              </Field>
            </div>
          </>
        ) : (
          <div className="stack stack--tight">
            <span className="field__label">Tramos, de mayor a menor</span>
            {scale.bands.map((band, index) => (
              <div className="band-row" key={index}>
                <input name="bandLabel" value={band.label} onChange={(event) => setBand(index, { label: event.target.value })} aria-label={`Nombre del tramo ${index + 1}`} placeholder="Nombre" maxLength={40} disabled={!canEdit} />
                <label className="band-row__min">
                  <span className="sr-only">Desde (%)</span>
                  <input name="bandMin" type="number" min={0} max={100} value={band.minPercent} onChange={(event) => setBand(index, { minPercent: Number(event.target.value) })} aria-label={`Porcentaje mínimo del tramo ${index + 1}`} disabled={!canEdit} />
                  <span aria-hidden>%</span>
                </label>
                <label className="check small">
                  <input type="checkbox" name="bandPassing" value={index} checked={band.passing} onChange={(event) => setBand(index, { passing: event.target.checked })} disabled={!canEdit} />
                  Aprueba
                </label>
                {canEdit && scale.bands.length > 2 && (
                  <button type="button" className="icon-button" aria-label={`Quitar el tramo ${band.label || index + 1}`} onClick={() => set({ bands: scale.bands.filter((_, i) => i !== index) })}>
                    <Trash2 size={15} aria-hidden />
                  </button>
                )}
              </div>
            ))}
            {canEdit && scale.bands.length < 12 && (
              <button type="button" className="button button--quiet button--small" style={{ alignSelf: "flex-start" }} onClick={() => set({ bands: [...scale.bands, { label: "", minPercent: 0, passing: false }] })}>
                <Plus size={15} aria-hidden /> Agregar tramo
              </button>
            )}
          </div>
        )}
        {problem && <p className="notice notice--error">{problem}</p>}
        {canEdit && <div><SubmitButton>Guardar escala</SubmitButton></div>}
      </div>

      <div className="scale-preview" aria-live="polite">
        <span className="field__label">Así se convierte</span>
        <table className="table table--compact">
          <thead>
            <tr><th scope="col">Logro</th><th scope="col">Nota</th></tr>
          </thead>
          <tbody>
            {PREVIEW.map((percent) => {
              const result = problem ? null : gradeFromPercent(scale, percent, locale);
              return (
                <tr key={percent}>
                  <td>{percent} %</td>
                  <td>{result ? <span className={`grade-pill ${result.passed ? "grade-pill--pass" : "grade-pill--fail"}`}>{result.label}</span> : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ActionForm>
  );
}
