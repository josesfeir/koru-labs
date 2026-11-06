import type { Metadata } from "next";
import Link from "next/link";

import { acceptInvitation } from "@/src/actions/community";
import { ActionForm } from "@/src/components/action-form";
import { BrandMark } from "@/src/components/brand";
import { SubmitButton } from "@/src/components/ui";
import { roleLabels } from "@/src/lib/auth/permissions";
import { getCurrentUser } from "@/src/lib/auth/session";
import { hashToken } from "@/src/lib/auth/tokens";
import { prisma } from "@/src/lib/db";

export const metadata: Metadata = { title: "Invitación" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await getCurrentUser();
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { community: true },
  });
  const valid =
    invitation &&
    !invitation.acceptedAt &&
    !invitation.revokedAt &&
    invitation.expiresAt > new Date() &&
    !invitation.community.deletedAt;

  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark />
        {!valid ? (
          <>
            <h1>Esta invitación ya no es válida</h1>
            <p>Pide a la comunidad que te envíe una nueva.</p>
          </>
        ) : (
          <>
            <h1>Te invitaron a {invitation.community.name}</h1>
            <p>Entrarás como {roleLabels[invitation.role].toLowerCase()}. La invitación es para {invitation.email}.</p>
            {user ? (
              <ActionForm action={acceptInvitation} fields={{ token }}>
                <SubmitButton>Aceptar invitación</SubmitButton>
              </ActionForm>
            ) : (
              <div className="stack stack--tight">
                <Link className="button button--primary" href={`/register?next=${encodeURIComponent(`/invite/${token}`)}`}>Crear cuenta</Link>
                <Link className="button button--quiet" href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}>Ya tengo cuenta</Link>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
