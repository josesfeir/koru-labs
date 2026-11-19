import type { Metadata } from "next";

import type { Brand } from "./brand";

export const platformColors = { background: "#f9fafb", theme: "#f9fafb", themeDark: "#131518" };

/**
 * Íconos de pestaña, de iOS y enlace al manifest según la marca.
 * Una marca blanca nunca hereda el logo de Koru Hub: usa su propio logo o ninguno.
 */
export function iconMetadata(brand: Brand, manifestQuery = ""): Pick<Metadata, "icons" | "manifest" | "appleWebApp" | "applicationName"> {
  const manifest = `/manifest.webmanifest${manifestQuery}`;
  if (brand.whiteLabel) {
    return {
      applicationName: brand.name,
      manifest,
      appleWebApp: { title: brand.name },
      icons: brand.logoUrl ? { icon: brand.logoUrl, apple: brand.logoUrl } : { icon: "data:," },
    };
  }
  return {
    applicationName: "Koru Hub",
    manifest,
    appleWebApp: { title: "Koru Hub" },
    icons: {
      icon: [
        { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
        { url: "/icons/favicon-192.png", sizes: "192x192", type: "image/png" },
      ],
      apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
    },
  };
}
