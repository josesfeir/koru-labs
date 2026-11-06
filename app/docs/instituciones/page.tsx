import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Instituciones" };

export default function InstitutionsDocsPage() {
  return (
    <>
      <h1>Instituciones</h1>
      <p>Koru Hub también sirve a institutos de capacitación, universidades, empresas y organizaciones sin fines de lucro.</p>

      <h2 id="crear">Crea tu organización</h2>
      <ol>
        <li>Crea una cuenta y entra a <Link href="/new">Crear comunidad</Link>.</li>
        <li>Elige el tipo de organización y escribe tu nombre legal y sitio web.</li>
        <li>Publica tus cursos e invita a tu equipo.</li>
      </ol>
      <p>Si ya tienes una comunidad, cambia estos datos en <strong>Administrar → Ajustes</strong>.</p>

      <h2 id="verificacion">Verificación</h2>
      <p>El equipo de Koru Hub revisa los datos de cada institución. Si son correctos, tu organización muestra el sello <strong>Verificada</strong> en su página pública y en el directorio. Si cambias el tipo de organización o el nombre legal, la verificación se quita y debe revisarse otra vez.</p>

      <h2 id="roles">Equipo y roles</h2>
      <div className="table-scroll">
        <table className="docs-table">
          <thead><tr><th>Rol</th><th>Para quién</th></tr></thead>
          <tbody>
            <tr><td>Dueño</td><td>Responsable de la organización. Controla pagos, marca blanca y API.</td></tr>
            <tr><td>Administrador</td><td>Dirección o coordinación general.</td></tr>
            <tr><td>Community manager</td><td>Coordinación de contenido y comunidad.</td></tr>
            <tr><td>Instructor</td><td>Docentes que crean cursos.</td></tr>
            <tr><td>Moderador</td><td>Revisión de publicaciones y reportes.</td></tr>
            <tr><td>Agente</td><td>Soporte a estudiantes.</td></tr>
            <tr><td>Miembro</td><td>Estudiantes y participantes.</td></tr>
          </tbody>
        </table>
      </div>

      <h2 id="matricula">Matricular estudiantes desde otro sistema</h2>
      <p>Con una clave de escritura puedes crear invitaciones desde tu sistema académico. Consulta <Link href="/docs/api#create-invitation">Crear una invitación</Link>.</p>

      <h2 id="marca">Tu propia marca</h2>
      <p>Las instituciones pueden solicitar <Link href="/docs/white-label">marca blanca</Link>.</p>
    </>
  );
}
