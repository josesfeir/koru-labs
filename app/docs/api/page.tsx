import type { Metadata } from "next";

import { endpoints, type ApiEndpoint } from "@/src/lib/api/spec";
import { appUrl } from "@/src/lib/email";

export const metadata: Metadata = { title: "Referencia de la API" };

function curlExample(endpoint: ApiEndpoint, base: string) {
  const path = endpoint.path.replace("{id}", "ID");
  const lines = [`curl${endpoint.method === "POST" ? " -X POST" : ""} ${base}${path}`, `  -H "Authorization: Bearer TU_CLAVE"`];
  if (endpoint.body) {
    const sample = Object.fromEntries(
      endpoint.body
        .filter((field) => field.required)
        .map((field) => [field.name, field.type === "integer" ? 50 : field.name === "email" ? "persona@ejemplo.com" : "Asistencia presencial"]),
    );
    lines.push(`  -H "Content-Type: application/json"`, `  -d '${JSON.stringify(sample)}'`);
  }
  return lines.join(" \\\n");
}

export default function ApiReferencePage() {
  const base = appUrl("/api/v1");
  const tags = [...new Set(endpoints.map((endpoint) => endpoint.tag))];

  return (
    <>
      <h1>Referencia de la API</h1>
      <p>URL base: <code className="inline-code">{base}</code>. También está disponible como <a href="/api/v1/openapi.json">documento OpenAPI 3.1</a>.</p>

      {tags.map((tag) => (
        <section key={tag}>
          <h2 id={tag.toLowerCase()}>{tag}</h2>
          {endpoints
            .filter((endpoint) => endpoint.tag === tag)
            .map((endpoint) => (
              <article className="endpoint" id={endpoint.id} key={endpoint.id}>
                <h3 style={{ marginTop: 0 }}>{endpoint.summary}</h3>
                <div className="endpoint__line">
                  <span className={`method${endpoint.method === "POST" ? " method--post" : ""}`}>{endpoint.method}</span>
                  <code className="inline-code">{endpoint.path}</code>
                  <span className="tag">{endpoint.scope === "WRITE" ? "Requiere escritura" : "Lectura"}</span>
                </div>
                <p style={{ marginTop: 8 }}>{endpoint.description}</p>

                {endpoint.params && (
                  <div className="table-scroll">
                    <table className="docs-table">
                      <thead><tr><th>Parámetro</th><th>En</th><th>Descripción</th></tr></thead>
                      <tbody>
                        {endpoint.params.map((param) => (
                          <tr key={param.name}>
                            <td><code className="inline-code">{param.name}</code></td>
                            <td>{param.in === "path" ? "Ruta" : "Consulta"}</td>
                            <td>{param.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {endpoint.body && (
                  <div className="table-scroll">
                    <table className="docs-table">
                      <thead><tr><th>Campo</th><th>Tipo</th><th>Descripción</th></tr></thead>
                      <tbody>
                        {endpoint.body.map((field) => (
                          <tr key={field.name}>
                            <td><code className="inline-code">{field.name}</code>{field.required && " *"}</td>
                            <td>{field.type === "integer" ? "Entero" : "Texto"}</td>
                            <td>{field.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <pre className="code-block"><code>{curlExample(endpoint, base)}</code></pre>
                <p className="small muted">Respuesta {endpoint.status}</p>
                <pre className="code-block"><code>{JSON.stringify(endpoint.example, null, 2)}</code></pre>
              </article>
            ))}
        </section>
      ))}
    </>
  );
}
