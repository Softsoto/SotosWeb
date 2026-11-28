/* ============================================================
   Sotos — cifrado de las copias que salen del servidor (formato SOTB v1)
   Todo lo que va a otro disco o a S3 sale cifrado con AES-256-GCM por bloques de 1 MiB,
   autenticados con la cabecera y el número de bloque (no se pueden reordenar, cortar ni cambiar).
   La clave es aleatoria y vive en DATA_DIR/clave-copias.key: NUNCA entra en una copia (ni local ni
   de fuera), así quien consiga el bucket o el disco no tiene nada legible, ni siquiera secrets.json.
   El administrador la descarga y la guarda aparte: sin ella las copias de fuera no se pueden restaurar.
     cabecera (24 B): "SOTB" · v1 · log2(bloque)=20 · 00 00 · id de clave (8 B) · prefijo de nonce (8 B)
     bloques: cifrado ‖ etiqueta (16 B); nonce = prefijo ‖ índice (u32 BE); AAD = cabecera ‖ índice ‖ final (1 B)
   © 2026 Sebastian Sotomontes
   ============================================================ */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const KEY_FILE_NAME = "clave-copias.key";
const MAGIC = Buffer.from("SOTB"), HEAD = 24, CHUNK = 1 << 20, TAG = 16;

export function keyPath(dataDir) { return path.join(dataDir, KEY_FILE_NAME); }
/** la clave de copias (se crea la primera vez) */
export function backupKey(dataDir) {
  const p = keyPath(dataDir);
  if (!fs.existsSync(p)) fs.writeFileSync(p, crypto.randomBytes(32).toString("hex") + "\n", { mode: 0o600 });
  return parseKey(fs.readFileSync(p, "utf8"));
}
export function parseKey(text) {
  const m = String(text || "").match(/(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/i), hex = m ? m[0] : ""; // el archivo descargado trae texto alrededor
  if (hex.length !== 64) throw Object.assign(new Error("La clave de copias debe tener 64 caracteres hexadecimales"), { status: 400 });
  return Buffer.from(hex, "hex");
}
export const keyId = (key) => crypto.createHash("sha256").update("SOTB/id").update(key).digest().subarray(0, 8);
export const keyIdHex = (key) => keyId(key).toString("hex");
/** tamaño exacto del archivo cifrado (sirve para saber si un objeto ya está subido) */
export const encSize = (n) => HEAD + n + Math.max(1, Math.ceil(n / CHUNK)) * TAG;

function header(key) { const h = Buffer.alloc(HEAD); MAGIC.copy(h, 0); h[4] = 1; h[5] = 20; keyId(key).copy(h, 8); crypto.randomBytes(8).copy(h, 16); return h; }
const nonce = (h, i) => { const n = Buffer.alloc(12); h.copy(n, 0, 16, 24); n.writeUInt32BE(i, 8); return n; };
const aad = (h, i, fin) => { const a = Buffer.alloc(HEAD + 5); h.copy(a, 0); a.writeUInt32BE(i, HEAD); a[HEAD + 4] = fin ? 1 : 0; return a; };

/** cifra un archivo en otro (lectura por bloques: no carga el archivo entero) */
export function encryptFile(key, src, dst) {
  const size = fs.statSync(src).size, h = header(key), fdIn = fs.openSync(src, "r"), fdOut = fs.openSync(dst, "w");
  try {
    fs.writeSync(fdOut, h); const buf = Buffer.alloc(CHUNK); let pos = 0, i = 0;
    do {
      const n = fs.readSync(fdIn, buf, 0, Math.min(CHUNK, size - pos), pos); pos += n; const fin = pos >= size;
      const c = crypto.createCipheriv("aes-256-gcm", key, nonce(h, i)); c.setAAD(aad(h, i, fin));
      fs.writeSync(fdOut, Buffer.concat([c.update(buf.subarray(0, n)), c.final(), c.getAuthTag()])); i++;
      if (fin) break;
    } while (true);
  } finally { fs.closeSync(fdIn); fs.closeSync(fdOut); }
}
/** descifra (falla si la clave no es la correcta o si alguien tocó un solo byte) */
export function decryptFile(key, src, dst) {
  const size = fs.statSync(src).size, fdIn = fs.openSync(src, "r"), h = Buffer.alloc(HEAD);
  fs.readSync(fdIn, h, 0, HEAD, 0);
  if (!h.subarray(0, 4).equals(MAGIC) || h[4] !== 1) { fs.closeSync(fdIn); throw new Error("No es una copia cifrada de Sotos (SOTB)"); }
  if (!h.subarray(8, 16).equals(keyId(key))) { fs.closeSync(fdIn); throw new Error("Esta copia se cifró con otra clave de copias"); }
  const fdOut = fs.openSync(dst, "w");
  try {
    let pos = HEAD, i = 0; const block = Buffer.alloc(CHUNK + TAG);
    while (pos < size) {
      const n = fs.readSync(fdIn, block, 0, Math.min(CHUNK + TAG, size - pos), pos); pos += n; const fin = pos >= size;
      if (n < TAG) throw new Error("Copia cortada");
      const d = crypto.createDecipheriv("aes-256-gcm", key, nonce(h, i)); d.setAAD(aad(h, i, fin)); d.setAuthTag(block.subarray(n - TAG, n));
      fs.writeSync(fdOut, Buffer.concat([d.update(block.subarray(0, n - TAG)), d.final()])); i++;
    }
    if (i === 0) throw new Error("Copia cortada");
  } catch (e) { fs.closeSync(fdOut); fs.rmSync(dst, { force: true }); fs.closeSync(fdIn); throw new Error(/auth|unable to authenticate/i.test(e.message) ? "La copia está dañada o fue modificada" : e.message); }
  fs.closeSync(fdOut); fs.closeSync(fdIn);
}
