import { cache } from "react";
import { headers } from "next/headers";

import { prisma } from "./db";
import { hostWithoutPort } from "./domain";
import { appUrl } from "./email";

export type Brand = {
  name: string;
  logoUrl: string | null;
  whiteLabel: boolean;
  slug: string | null;
};

export const platformBrand: Brand = { name: "Koru Hub", logoUrl: null, whiteLabel: false, slug: null };

type BrandableCommunity = {
  slug: string;
  logoUrl: string | null;
  whiteLabel?: { status: string; brandName: string } | null;
};

/** Solo una marca blanca aprobada cambia la identidad visible. */
export function brandForCommunity(community: BrandableCommunity): Brand {
  const config = community.whiteLabel;
  if (config?.status !== "APPROVED") return platformBrand;
  return { name: config.brandName, logoUrl: community.logoUrl, whiteLabel: true, slug: community.slug };
}

function isPlatformHost(host: string) {
  return (
    !host ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".vercel.app") ||
    host === hostWithoutPort(new URL(appUrl()).host)
  );
}

/** Marca según el dominio de la petición. Los dominios propios evitan la consulta. */
export const getHostBrand = cache(async (): Promise<Brand> => {
  const host = hostWithoutPort((await headers()).get("host"));
  if (isPlatformHost(host)) return platformBrand;
  const config = await prisma.whiteLabelConfig.findFirst({
    where: {
      customDomain: host,
      status: "APPROVED",
      community: { deletedAt: null, suspendedAt: null },
    },
    include: { community: { select: { slug: true, logoUrl: true } } },
  });
  return config ? brandForCommunity({ ...config.community, whiteLabel: config }) : platformBrand;
});
