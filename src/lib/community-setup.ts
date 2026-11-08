import type { Prisma } from "../generated/prisma/client";

import { defaultBadges, defaultLevels } from "./gamification/levels";
import { presetForCountry } from "./grading/scale";

/** Todo lo que una comunidad nueva necesita para funcionar desde el primer minuto. */
export async function provisionCommunity(tx: Prisma.TransactionClient, communityId: string, countryCode = "CL") {
  const scale = presetForCountry(countryCode);
  await tx.gradingScale.create({ data: { ...scale, bands: scale.bands, communityId, isDefault: true } });
  await tx.gamificationConfig.create({ data: { communityId } });
  await tx.level.createMany({ data: defaultLevels.map((level) => ({ ...level, communityId })) });
  await tx.badge.createMany({ data: defaultBadges.map((badge) => ({ ...badge, communityId })) });
  await tx.category.createMany({
    data: [
      { communityId, name: "General", slug: "general", position: 0 },
      { communityId, name: "Preguntas", slug: "preguntas", position: 1 },
      { communityId, name: "Anuncios", slug: "anuncios", position: 2, staffOnly: true },
    ],
  });
}
