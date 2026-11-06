import type { Metadata } from "next";

import { getCommunity } from "@/src/lib/auth/guards";
import { brandForCommunity, platformBrand } from "@/src/lib/brand";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const community = await getCommunity((await params).slug);
  const brand = community ? brandForCommunity(community) : platformBrand;
  return {
    title: { default: community?.name ?? brand.name, template: `%s · ${brand.name}` },
    ...(brand.whiteLabel && brand.logoUrl ? { icons: { icon: brand.logoUrl } } : {}),
  };
}

export default function CommunityRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
