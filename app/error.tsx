"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>Algo salió mal</h1>
        <p>No pudimos cargar esta página. Inténtalo de nuevo en unos segundos.</p>
        <button className="button button--primary" type="button" onClick={reset}>Reintentar</button>
      </div>
    </main>
  );
}
