import type { Metadata } from "next";

import { getCommunity } from "@/src/lib/auth/guards";
import { iconMetadata } from "@/src/lib/app-icons";
import { brandForCommunity, platformBrand } from "@/src/lib/brand";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const community = await getCommunity((await params).slug);
  const brand = community ? brandForCommunity(community) : platformBrand;
  return {
    title: { default: community?.name ?? brand.name, template: `%s · ${brand.name}` },
    // En el dominio de Koru Hub, una comunidad con marca blanca se instala con su propia marca.
    ...(brand.whiteLabel && community ? iconMetadata(brand, `?c=${encodeURIComponent(community.slug)}`) : {}),
  };
}

export default function CommunityRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
