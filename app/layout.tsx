import type { Metadata } from "next";
import "@fontsource-variable/outfit";
import "@fontsource-variable/manrope";
import "./globals.css";

import { themeScript } from "@/src/components/theme-toggle";

export const metadata: Metadata = {
  title: {
    default: "Koru Hub — Comunidades que crecen",
    template: "%s · Koru Hub",
  },
  description:
    "Crea tu comunidad con conversación, cursos, eventos y gamificación en un solo lugar, y adminístrala sin depender de nadie.",
};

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
