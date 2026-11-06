import { createToken, hashToken } from "./auth/tokens";
import { audit } from "./community";
import { prisma } from "./db";
import { appUrl, sendEmail } from "./email";
import type { CommunityRole } from "./auth/permissions";

/** Reemplaza cualquier invitación vigente para ese correo y devuelve el enlace de un solo uso. */
export async function createInvitation(input: {
  community: { id: string; name: string };
  email: string;
  role: Exclude<CommunityRole, "OWNER">;
  invitedBy: { id: string; name: string };
  brandName: string;
}) {
  const { community, email, role, invitedBy, brandName } = input;
  const token = createToken();
  await prisma.$transaction(async (tx) => {
    await tx.invitation.updateMany({
      where: { communityId: community.id, email, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.invitation.create({
      data: {
        communityId: community.id,
        email,
        role,
        tokenHash: hashToken(token),
        invitedById: invitedBy.id,
        expiresAt: new Date(Date.now() + 14 * 86_400_000),
      },
    });
    await audit(tx, {
      communityId: community.id,
      actorId: invitedBy.id,
      action: "invitation.created",
      targetType: "Invitation",
      metadata: { email, role },
    });
  });

  const link = appUrl(`/invite/${token}`);
  const sent = await sendEmail(
    email,
    `Te invitaron a ${community.name} en ${brandName}`,
    `${invitedBy.name} te invitó a ${community.name}. Acepta aquí (vence en 14 días):\n\n${link}`,
  );
  return { link, sent };
}
