"use client";

export function PrintButton() {
  return (
    <button className="button button--quiet" type="button" onClick={() => window.print()}>
      Imprimir o guardar en PDF
    </button>
  );
}
