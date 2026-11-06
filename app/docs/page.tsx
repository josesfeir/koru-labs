import type { Metadata } from "next";
import Link from "next/link";

import { API_RATE_LIMIT } from "@/src/lib/api/http-constants";
import { appUrl } from "@/src/lib/email";

export const metadata: Metadata = { title: "Primeros pasos" };

export default function DocsHomePage() {
  const base = appUrl("/api/v1");
  return (
    <>
      <h1>Primeros pasos</h1>
      <p>La API de Koru Hub conecta tu comunidad con otros sistemas: un sitio web, un CRM o el sistema académico de tu institución.</p>

      <h2 id="clave">1. Crea una clave</h2>
      <p>Solo el dueño de la comunidad puede crear claves.</p>
      <ol>
        <li>Abre tu comunidad y entra a <strong>Administrar → API</strong>.</li>
        <li>Ponle un nombre y elige <strong>Solo lectura</strong> o <strong>Lectura y escritura</strong>.</li>
        <li>Copia la clave. Solo se muestra una vez.</li>
      </ol>

      <h2 id="peticion">2. Haz tu primera petición</h2>
      <p>Envía la clave en el encabezado <code className="inline-code">Authorization</code>:</p>
      <pre className="code-block"><code>{`curl ${base}/community \\
  -H "Authorization: Bearer TU_CLAVE"`}</code></pre>

      <h2 id="seguridad">Mantén tu clave segura</h2>
      <ul>
        <li>Úsala solo desde tu servidor. La API no admite llamadas directas desde el navegador.</li>
        <li>Guárdala en una variable de entorno, nunca en el código.</li>
        <li>Si se filtra, revócala en <strong>Administrar → API</strong> y crea otra. Revocarla la desactiva al instante.</li>
      </ul>

      <h2 id="alcance">Alcance</h2>
      <p>Cada clave pertenece a una sola comunidad y solo puede ver sus datos. Algunas respuestas incluyen correos de miembros: trátalos como datos personales.</p>

      <h2 id="respuestas">Formato de las respuestas</h2>
      <p>Todas las respuestas son JSON. Los resultados vienen en <code className="inline-code">data</code>, y las listas agregan <code className="inline-code">pagination</code>:</p>
      <pre className="code-block"><code>{`{
  "data": [],
  "pagination": { "page": 1, "limit": 25, "hasMore": false }
}`}</code></pre>
      <p>Para pedir más resultados, usa <code className="inline-code">?page=2</code> y <code className="inline-code">?limit=100</code>. El máximo es 100 por página.</p>

      <h2 id="errores">Errores</h2>
      <pre className="code-block"><code>{`{
  "error": { "code": "not_found", "message": "Ese miembro no existe en esta comunidad." }
}`}</code></pre>
      <div className="table-scroll">
        <table className="docs-table">
          <thead><tr><th>Estado</th><th>Código</th><th>Significado</th></tr></thead>
          <tbody>
            <tr><td>400</td><td><code className="inline-code">invalid_request</code>, <code className="inline-code">invalid_json</code></td><td>Los datos enviados no son válidos.</td></tr>
            <tr><td>401</td><td><code className="inline-code">unauthorized</code></td><td>Falta la clave, no es válida o fue revocada.</td></tr>
            <tr><td>403</td><td><code className="inline-code">insufficient_scope</code></td><td>Una clave de lectura intentó escribir.</td></tr>
            <tr><td>404</td><td><code className="inline-code">not_found</code></td><td>El recurso no existe en tu comunidad.</td></tr>
            <tr><td>429</td><td><code className="inline-code">rate_limited</code></td><td>Superaste el límite de peticiones.</td></tr>
            <tr><td>500</td><td><code className="inline-code">internal_error</code></td><td>Falló algo de nuestro lado.</td></tr>
          </tbody>
        </table>
      </div>

      <h2 id="limites">Límites</h2>
      <p>Cada clave admite {API_RATE_LIMIT} peticiones por minuto. Si recibes un 429, espera un minuto antes de reintentar.</p>

      <p style={{ marginTop: 28 }}><Link href="/docs/api">Ver todos los endpoints →</Link></p>
    </>
  );
}
