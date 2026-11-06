import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BrandMark } from "@/src/components/brand";
import { PrintButton } from "@/src/components/print-button";
import { requireMember } from "@/src/lib/auth/guards";
import { brandForCommunity } from "@/src/lib/brand";
import { prisma } from "@/src/lib/db";
import { appUrl } from "@/src/lib/email";
import { formatDate } from "@/src/lib/format";

export const metadata: Metadata = { title: "Certificado" };

export default async function CertificatePage({ params }: { params: Promise<{ slug: string; courseSlug: string }> }) {
  const { slug, courseSlug } = await params;
  const { community, member, user } = await requireMember(slug);
  const enrollment = await prisma.enrollment.findFirst({
    where: { memberId: member.id, communityId: community.id, course: { slug: courseSlug }, completedAt: { not: null } },
    include: { course: true },
  });
  if (!enrollment?.completedAt || !enrollment.certificateCode) notFound();

  return (
    <main className="page page--narrow community-page stack">
      <section className="certificate">
        <BrandMark brand={brandForCommunity(community)} />
        <p className="muted" style={{ marginTop: 28 }}>{community.name} certifica que</p>
        <h1>{user.name}</h1>
        <p>completó el curso</p>
        <h2 style={{ fontSize: "1.4rem", marginTop: 6 }}>{enrollment.course.title}</h2>
        <p className="small muted" style={{ marginTop: 22 }}>{formatDate(enrollment.completedAt, community.timezone)}</p>
        <p className="small muted">Verificación: {appUrl(`/verify/${enrollment.certificateCode}`)}</p>
      </section>
      <div className="no-print"><PrintButton /></div>
    </main>
  );
}
