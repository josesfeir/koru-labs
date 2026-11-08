import { ChevronRight, FileText, ListChecks } from "lucide-react";
import Link from "next/link";

import { formatDateTime } from "@/src/lib/format";
import type { GradeResult } from "@/src/lib/grading/scale";

type Item = {
  assessment: { id: string; title: string; kind: "QUIZ" | "ASSIGNMENT"; weight: number; dueAt: Date | null; status: string };
  result: GradeResult | null;
  pending: boolean;
};

/** Lista de evaluaciones de un curso, vista por el estudiante. */
export function StudentAssessmentList({
  slug,
  items,
  timezone,
  locale,
}: {
  slug: string;
  items: Item[];
  timezone: string;
  locale: string;
}) {
  return (
    <div>
      {items.map(({ assessment, result, pending }) => (
        <Link className="list-row" href={`/community/${slug}/assessments/${assessment.id}`} key={assessment.id}>
          <span className="row" style={{ gap: 10, flexWrap: "nowrap", minWidth: 0 }}>
            {assessment.kind === "QUIZ" ? <ListChecks size={17} aria-hidden /> : <FileText size={17} aria-hidden />}
            <span style={{ minWidth: 0 }}>
              <strong>{assessment.title}</strong>
              <small>
                {assessment.kind === "QUIZ" ? "Cuestionario" : "Tarea"}
                {assessment.weight > 0 && ` · ${assessment.weight} %`}
                {assessment.status === "CLOSED"
                  ? " · cerrada"
                  : assessment.dueAt && ` · cierra ${formatDateTime(assessment.dueAt, timezone, locale)}`}
              </small>
            </span>
          </span>
          <span className="row" style={{ flexWrap: "nowrap" }}>
            {result ? (
              <span className={`grade-pill ${result.passed ? "grade-pill--pass" : "grade-pill--fail"}`}>{result.label}</span>
            ) : pending ? (
              <span className="tag tag--copper">En revisión</span>
            ) : (
              <span className="tag">Pendiente</span>
            )}
            <ChevronRight size={18} aria-hidden />
          </span>
        </Link>
      ))}
    </div>
  );
}
