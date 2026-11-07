import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const PREFIX = "v1";

/** ENCRYPTION_KEY: 32 bytes en base64. Se genera con `openssl rand -base64 32`. */
function encryptionKey(): Buffer | null {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

export function canEncrypt() {
  return encryptionKey() !== null;
}

/** AES-256-GCM. El resultado incluye IV y etiqueta, así que se guarda en una sola columna. */
export function encryptSecret(plain: string) {
  const key = encryptionKey();
  if (!key) throw new Error("ENCRYPTION_KEY falta o no tiene 32 bytes en base64.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [PREFIX, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(":");
}

/** Devuelve null si no hay clave o el valor fue alterado o cifrado con otra clave. */
export function decryptSecret(value: string): string | null {
  const key = encryptionKey();
  const [prefix, iv, tag, data] = value.split(":");
  if (!key || prefix !== PREFIX || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
