import type { Metadata } from "next";
import "@fontsource-variable/outfit";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Koru Labs — Comunidades que crecen",
    template: "%s · Koru Labs",
  },
  description:
    "La plataforma operativa para crear, vender y hacer crecer comunidades con cursos, equipo y pagos locales.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
