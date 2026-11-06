"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("koru-theme", next);
    } catch {
      // Sin almacenamiento el tema dura hasta recargar.
    }
  }

  return (
    <button className="icon-button" type="button" onClick={toggle} aria-label="Cambiar tema claro u oscuro">
      <Sun className="theme-icon--dark" size={19} aria-hidden />
      <Moon className="theme-icon--light" size={19} aria-hidden />
    </button>
  );
}

/** Se ejecuta antes de pintar para evitar el destello de tema incorrecto. */
export const themeScript = `(function(){try{var s=localStorage.getItem("koru-theme");var d=s||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=d}catch(e){document.documentElement.dataset.theme="light"}})()`;
