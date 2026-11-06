import type { Metadata } from "next";

export const metadata: Metadata = { title: "Marca blanca" };

export default function WhiteLabelDocsPage() {
  return (
    <>
      <h1>Marca blanca</h1>
      <p>La marca blanca presenta tu comunidad con tu nombre y tu logo, sin la marca Koru Hub. Requiere aprobación de la plataforma.</p>

      <h2 id="incluye">Qué incluye</h2>
      <ul>
        <li>Tu nombre y logo en la cabecera de tu página pública y en los certificados.</li>
        <li>Tu nombre en el título de la pestaña del navegador y en los correos de invitación.</li>
        <li>Tu logo como ícono del sitio.</li>
        <li>Tu dominio, si lo solicitas.</li>
      </ul>

      <h2 id="solicitar">Cómo solicitarla</h2>
      <ol>
        <li>Como dueño, entra a <strong>Administrar → Marca blanca</strong>.</li>
        <li>Escribe el nombre de tu marca, tu dominio y un correo de soporte.</li>
        <li>Envía la solicitud. Recibirás una notificación con la respuesta.</li>
      </ol>
      <p>Cambiar el nombre o el dominio vuelve a enviar la solicitud a revisión, y la marca blanca deja de mostrarse hasta que se apruebe.</p>

      <h2 id="dominio">Dominio propio</h2>
      <p>Después de la aprobación, el equipo de Koru Hub agrega tu dominio a la plataforma y te indica el registro DNS que debes crear. Cuando el dominio esté activo, su página de inicio abrirá tu comunidad.</p>

      <h2 id="revocar">Revocación</h2>
      <p>La plataforma puede revocar una marca blanca. Tu comunidad y sus datos se conservan, y vuelve a mostrarse con la marca Koru Hub.</p>
    </>
  );
}
