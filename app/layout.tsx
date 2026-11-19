import type { Metadata, Viewport } from "next";
import "@fontsource-variable/outfit";
import "@fontsource-variable/manrope";
import "./globals.css";

import { themeScript } from "@/src/components/theme-toggle";
import { iconMetadata, platformColors } from "@/src/lib/app-icons";
import { getHostBrand } from "@/src/lib/brand";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: platformColors.theme },
    { media: "(prefers-color-scheme: dark)", color: platformColors.themeDark },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getHostBrand();
  if (brand.whiteLabel) {
    return { title: { default: brand.name, template: `%s · ${brand.name}` }, ...iconMetadata(brand) };
  }
  return {
    ...iconMetadata(brand),
    title: { default: "Koru Hub — Comunidades que crecen", template: "%s · Koru Hub" },
    description:
      "Comunidades, cursos y gamificación para creadores, institutos, universidades y empresas, en un solo lugar.",
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
