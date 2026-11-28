/* ============================================================
   Sotos — piezas de la copia en S3 que también usa el script de restauración (sin base de datos)
   © 2026 Sebastian Sotomontes
   ============================================================ */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { decryptFile } from "./cifra-copias.mjs";

/** clave para los nombres opacos (derivada de la clave de copias; nunca sale del servidor) */
export const namingKey = (key) => crypto.createHmac("sha256", key).update("sotos:offsite:nombres:v1").digest();
/** baja y descifra una lista cifrada de S3 (lanza si la clave no es la de la copia o la lista fue modificada) */
export async function readManifest(s3, k, key) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-lista-")), a = path.join(d, "c"), b = path.join(d, "p");
  try { fs.writeFileSync(a, Buffer.from(await (await s3.getStream(k)).arrayBuffer())); decryptFile(key, a, b); return JSON.parse(fs.readFileSync(b, "utf8")); }
  finally { fs.rmSync(d, { recursive: true, force: true }); }
}
