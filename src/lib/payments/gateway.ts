/**
 * PENDIENTE: integración de pasarela de pago (Mercado Pago).
 *
 * Mientras `getPaymentGateway()` devuelva null, la app funciona con acceso manual:
 * la persona solicita un plan y el dueño lo activa en Admin > Planes y pagos.
 *
 * Para integrar:
 *  1. Implementar `PaymentGateway` en `mercado-pago.ts` y devolverlo aquí.
 *  2. Guardar credenciales de cada comunidad en `PaymentConfig`, cifradas.
 *  3. Completar `app/api/webhooks/mercadopago/route.ts`: verificar la firma,
 *     registrar en `WebhookEvent` (único por proveedor + id) y solo entonces
 *     activar la `Subscription` y escribir `Payment` y `LedgerEntry`.
 *     El acceso nunca se activa desde el redirect del navegador.
 *  4. Pixel de Meta: al iniciar el pago, guardar si la persona dio consentimiento
 *     (`hasConsent()`) junto con `_fbp` y `_fbc`, porque el webhook no trae cookies.
 *     Con ese dato, enviar `Purchase` desde el webhook con `communityTarget()`,
 *     `buildServerEvent()` y `sendToMeta()` de `src/lib/meta`, usando el id del
 *     pago como `eventId` para que un reintento del webhook no duplique la compra.
 */
export type CheckoutRequest = {
  communityId: string;
  planId: string;
  subscriptionId: string;
  payerEmail: string;
  amount: number;
  currency: string;
  successUrl: string;
  failureUrl: string;
};

export type VerifiedWebhookEvent = {
  providerEventId: string;
  eventType: string;
  payload: unknown;
};

export interface PaymentGateway {
  createCheckout(request: CheckoutRequest): Promise<{ redirectUrl: string; providerReference: string }>;
  verifyWebhook(request: Request, rawBody: string): Promise<VerifiedWebhookEvent | null>;
}

export function getPaymentGateway(): PaymentGateway | null {
  return null;
}
