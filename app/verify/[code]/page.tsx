import type { Metadata } from "next";

import { BrandMark } from "@/src/components/brand";
import { brandForCommunity } from "@/src/lib/brand";
import { prisma } from "@/src/lib/db";
import { formatDate } from "@/src/lib/format";

export const metadata: Metadata = { title: "Verificar certificado" };

export default async function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const enrollment = await prisma.enrollment.findUnique({
    where: { certificateCode: code },
    include: { course: { include: { community: { include: { whiteLabel: true } } } }, member: { include: { user: true } } },
  });
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark brand={enrollment ? brandForCommunity(enrollment.course.community) : undefined} />
        {enrollment?.completedAt ? (
          <>
            <h1>Certificado válido</h1>
            <p>
              {enrollment.member.user.name} completó {enrollment.course.title} en {enrollment.course.community.name} el{" "}
              {formatDate(enrollment.completedAt, enrollment.course.community.timezone)}.
            </p>
          </>
        ) : (
          <>
            <h1>Certificado no encontrado</h1>
            <p>Revisa que el código sea correcto.</p>
          </>
        )}
      </div>
    </main>
  );
}
