import { NextResponse } from "next/server";

import { getPaymentGateway } from "@/src/lib/payments/gateway";

/**
 * PENDIENTE. Ver `src/lib/payments/gateway.ts`.
 * Responde 501 hasta que exista una pasarela: nunca acepta eventos sin verificar.
 */
export async function POST() {
  if (!getPaymentGateway()) {
    return NextResponse.json({ error: "Pasarela de pago no configurada" }, { status: 501 });
  }
  return NextResponse.json({ error: "Webhook sin implementar" }, { status: 501 });
}
