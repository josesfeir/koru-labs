import { z } from "zod";

import { apiRoute, readJson } from "@/src/lib/api/http";
import { brandForCommunity } from "@/src/lib/brand";
import { prisma } from "@/src/lib/db";
import { createInvitation } from "@/src/lib/invitations";

// Por API no se conceden roles administrativos: ADMIN y OWNER solo se dan desde la app.
const schema = z.object({
  email: z.email("email no es válido.").trim().toLowerCase(),
  role: z
    .enum(["COMMUNITY_MANAGER", "AGENT", "MODERATOR", "INSTRUCTOR", "MEMBER"], { error: "role no es válido." })
    .default("MEMBER"),
});

export const POST = apiRoute(
  "WRITE",
  async ({ community, key, request }) => {
    const body = schema.parse(await readJson(request));
    const whiteLabel = await prisma.whiteLabelConfig.findUnique({ where: { communityId: community.id } });
    const { link, sent } = await createInvitation({
      community,
      email: body.email,
      role: body.role,
      invitedBy: key.createdBy,
      brandName: brandForCommunity({ ...community, whiteLabel }).name,
    });
    return { data: { email: body.email, role: body.role, url: link, emailSent: sent } };
  },
  { status: 201 },
);
