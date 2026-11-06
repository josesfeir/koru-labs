import Link from "next/link";

import { BrandMark } from "@/src/components/brand";

export default function NotFound() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark />
        <h1>No encontramos esta página</h1>
        <p>Puede que el enlace esté mal escrito o que el contenido ya no exista.</p>
        <Link className="button button--primary" href="/">Volver al inicio</Link>
      </div>
    </main>
  );
}
