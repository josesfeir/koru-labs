export function appUrl(path = "") {
  const base =
    process.env.APP_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000");
  return `${base.replace(/\/$/, "")}${path}`;
}

/** Devuelve false si no hay proveedor configurado. Nunca interrumpe el flujo principal. */
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // El cuerpo lleva enlaces con tokens de un solo uso (restablecer, invitar): fuera de
    // desarrollo nunca se escribe en los logs, que en producción se guardan y se comparten.
    if (process.env.NODE_ENV === "production") {
      console.warn(`[email sin proveedor] No se envió "${subject}": falta RESEND_API_KEY.`);
    } else {
      console.info(`[email sin proveedor] ${subject} -> ${to}\n${text}`);
    }
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "Koru Hub <onboarding@resend.dev>",
        to,
        subject,
        text,
      }),
    });
    return response.ok;
  } catch (error) {
    console.error("No se pudo enviar el correo", error);
    return false;
  }
}
