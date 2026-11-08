import { NextResponse } from "next/server";

import { requireMember } from "@/src/lib/auth/guards";
import { can } from "@/src/lib/auth/permissions";
import { slugify } from "@/src/lib/format";
import { courseGradebook } from "@/src/lib/grading/data";
import { csvRow } from "@/src/lib/grading/csv";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string; courseId: string }> }) {
  const { slug, courseId } = await params;
  const { community, member } = await requireMember(slug);
  if (!can(member.role, "grades.grade")) return new NextResponse("No autorizado", { status: 403 });
  const book = await courseGradebook(community, courseId, 20000);
  if (!book) return new NextResponse("No encontrado", { status: 404 });

  const lines = [
    csvRow(["Estudiante", "Correo", ...book.assessments.map((item) => `${item.title} (${item.weight} %)`), "Nota final", "Estado"]),
    ...book.table.map(({ student, cells, final, complete }) =>
      csvRow([
        student.user.name,
        student.user.email,
        ...cells.map((cell) => cell?.result.label ?? ""),
        final?.label ?? "",
        !final ? "Sin notas" : !complete ? "Parcial" : final.passed ? "Aprobado" : "Reprobado",
      ]),
    ),
  ];
  // BOM para que Excel abra bien las tildes; punto y coma porque en Latinoamérica la coma es decimal.
  const body = "﻿" + lines.join("\r\n");
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="notas-${slugify(book.course.title) || "curso"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
