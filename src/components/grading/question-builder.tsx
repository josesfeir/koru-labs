"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";

import { addAssessmentQuestion } from "@/src/actions/grading";
import { ActionForm } from "@/src/components/action-form";
import { Field, SubmitButton } from "@/src/components/ui";
import { questionTypeLabels, questionTypes, type QuestionType } from "@/src/lib/grading/assessment";

const hints: Record<QuestionType, string> = {
  SINGLE_CHOICE: "Marca la alternativa correcta.",
  MULTIPLE_CHOICE: "Marca todas las correctas. Cada acierto suma y cada error resta, sin bajar de cero.",
  TRUE_FALSE: "Escribe una afirmación e indica si es verdadera o falsa.",
  SHORT_ANSWER: "Se acepta cualquiera de las respuestas, sin importar tildes ni mayúsculas.",
  ESSAY: "La corriges tú: el intento queda pendiente hasta que le pongas puntaje.",
};

export function QuestionBuilder({ slug, assessmentId }: { slug: string; assessmentId: string }) {
  const [type, setType] = useState<QuestionType>("SINGLE_CHOICE");
  // Solo se guardan identificadores: los textos viven en el DOM y el reinicio del formulario los limpia.
  const [rows, setRows] = useState([0, 1, 2, 3]);
  const [formKey, setFormKey] = useState(0);
  const choice = type === "SINGLE_CHOICE" || type === "MULTIPLE_CHOICE";

  return (
    <ActionForm key={formKey} action={addAssessmentQuestion} fields={{ slug, assessmentId }} className="stack question-builder" resetOnSuccess>
      <div className="form-grid">
        <Field label="Tipo de pregunta">
          <select name="type" value={type} onChange={(event) => setType(event.target.value as QuestionType)}>
            {questionTypes.map((option) => <option key={option} value={option}>{questionTypeLabels[option]}</option>)}
          </select>
        </Field>
        <Field label="Puntaje">
          <input name="points" type="number" min={0.5} max={1000} step={0.5} defaultValue={1} required />
        </Field>
      </div>
      <Field label={type === "TRUE_FALSE" ? "Afirmación" : "Enunciado"} hint="Admite Markdown.">
        <textarea name="prompt" required minLength={3} maxLength={4000} style={{ minHeight: 90 }} />
      </Field>

      {choice && (
        <fieldset className="option-list">
          <legend className="field__label">Alternativas</legend>
          {rows.map((rowId, index) => (
            <div className="option-row" key={rowId}>
              <input
                type={type === "SINGLE_CHOICE" ? "radio" : "checkbox"}
                name="correct"
                value={index}
                aria-label={`Marcar la alternativa ${index + 1} como correcta`}
              />
              <input
                name="option"
                placeholder={`Alternativa ${String.fromCharCode(65 + index)}`}
                aria-label={`Alternativa ${index + 1}`}
                maxLength={500}
              />
              {rows.length > 2 && (
                <button type="button" className="icon-button" aria-label={`Quitar la alternativa ${index + 1}`} onClick={() => setRows(rows.filter((id) => id !== rowId))}>
                  <X size={15} aria-hidden />
                </button>
              )}
            </div>
          ))}
          {rows.length < 10 && (
            <button type="button" className="button button--quiet button--small" onClick={() => setRows([...rows, Math.max(...rows) + 1])}>
              <Plus size={15} aria-hidden /> Agregar alternativa
            </button>
          )}
        </fieldset>
      )}

      {type === "TRUE_FALSE" && (
        <fieldset className="row">
          <legend className="field__label">Respuesta correcta</legend>
          <label className="check"><input type="radio" name="truth" value="0" required /> Verdadero</label>
          <label className="check"><input type="radio" name="truth" value="1" /> Falso</label>
        </fieldset>
      )}

      {type === "SHORT_ANSWER" && (
        <Field label="Respuestas aceptadas" hint="Una por línea.">
          <textarea name="accepted" required style={{ minHeight: 70 }} placeholder={"1810\nmil ochocientos diez"} />
        </Field>
      )}

      <Field label="Retroalimentación (opcional)" hint="Se muestra al estudiante después de entregar, si activas mostrar respuestas.">
        <input name="explanation" maxLength={2000} />
      </Field>
      <p className="small muted">{hints[type]}</p>
      <div className="row">
        <SubmitButton variant="quiet">Agregar pregunta</SubmitButton>
        <button type="button" className="link-button small" onClick={() => { setRows([0, 1, 2, 3]); setFormKey((key) => key + 1); }}>
          Limpiar
        </button>
      </div>
    </ActionForm>
  );
}
