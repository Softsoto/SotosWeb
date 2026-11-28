/* ============================================================
   Sotos — sobres cifrados para secretos guardados en la base de datos
   AES-256-GCM con IV aleatorio por secreto, etiqueta autenticada, versión del sobre y un «propósito» como AAD
   (p. ej. "sotos:wacloud:token:v1"), así un campo cifrado no se puede pegar en otro.
   Clave: SOTOS_SECRETS_KEY (64 hex o base64 de 32 bytes; lo recomendable en producción, fuera del disco de datos)
          o, si no está, DATA/clave-secretos.key (se crea sola, permisos 600).
   Ojo: una copia que lleve la base de datos Y el archivo de clave no separa nada; con SOTOS_SECRETS_KEY sí.
   Formato: "sv1:" + base64( iv(12) ‖ tag(16) ‖ cifrado )
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR } from "./db.mjs";

export const KEY_FILE = "clave-secretos.key";
let cached = null;
export function secretsKey() {
  if (cached) return cached;
  const env = (process.env.SOTOS_SECRETS_KEY || "").trim();
  if (env) {
    const k = /^[0-9a-f]{64}$/i.test(env) ? Buffer.from(env, "hex") : Buffer.from(env, "base64");
    if (k.length !== 32) throw new Error("SOTOS_SECRETS_KEY debe tener 32 bytes (64 caracteres hex o base64)");
    return (cached = k);
  }
  const f = path.join(DATA_DIR, KEY_FILE);
  if (!fs.existsSync(f)) { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(f, crypto.randomBytes(32).toString("hex") + "\n", { mode: 0o600, flag: "wx" }); }
  const k = Buffer.from(fs.readFileSync(f, "utf8").trim(), "hex"); if (k.length !== 32) throw new Error("El archivo de clave de secretos está dañado");
  return (cached = k);
}
export const isSealed = (v) => typeof v === "string" && v.startsWith("sv1:");
export function seal(purpose, plain, key = secretsKey()) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key, iv); c.setAAD(Buffer.from(purpose));
  const ct = Buffer.concat([c.update(String(plain), "utf8"), c.final()]);
  return "sv1:" + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}
/** descifra; lanza si la clave no es la correcta o el sobre fue manipulado (nunca devuelve datos parciales) */
export function unseal(purpose, env, key = secretsKey()) {
  if (!isSealed(env)) throw new Error("No es un secreto cifrado");
  const b = Buffer.from(env.slice(4), "base64"); if (b.length < 29) throw new Error("Secreto cifrado dañado");
  const d = crypto.createDecipheriv("aes-256-gcm", key, b.subarray(0, 12)); d.setAAD(Buffer.from(purpose)); d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
export const _resetKeyCache = () => { cached = null; }; // pruebas
