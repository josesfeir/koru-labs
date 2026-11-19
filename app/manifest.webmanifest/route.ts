import { platformColors } from "@/src/lib/app-icons";
import { getCommunity } from "@/src/lib/auth/guards";
import { brandForCommunity, getHostBrand, type Brand } from "@/src/lib/brand";

export const dynamic = "force-dynamic";

/**
 * Manifest de la web app. En un dominio propio se usa esa marca blanca; en el dominio
 * de Koru Hub, `?c=<slug>` lo pide para una comunidad con marca blanca aprobada.
 */
export async function GET(request: Request) {
  let brand: Brand = await getHostBrand();
  const slug = new URL(request.url).searchParams.get("c");
  if (!brand.whiteLabel && slug) {
    const community = await getCommunity(slug);
    if (community) brand = brandForCommunity(community);
  }

  const manifest = brand.whiteLabel
    ? {
        name: brand.name,
        short_name: brand.name.slice(0, 30),
        start_url: brand.slug ? `/community/${brand.slug}` : "/",
        scope: "/",
        display: "standalone",
        background_color: platformColors.background,
        theme_color: platformColors.theme,
        icons: brand.logoUrl ? [{ src: brand.logoUrl, sizes: "any" }] : [],
      }
    : {
        name: "Koru Hub",
        short_name: "Koru Hub",
        description: "Comunidades, cursos y gamificación en un solo lugar.",
        lang: "es",
        start_url: "/dashboard",
        scope: "/",
        display: "standalone",
        background_color: platformColors.background,
        theme_color: platformColors.theme,
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      };

  return Response.json(manifest, {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" },
  });
}
