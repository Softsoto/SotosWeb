/* ============================================================
   Sotos — cuota por cuenta con reservas persistentes (Archivos y Bóveda)
   Qué cuenta en la cuota (bytes lógicos):
     · Archivos: tamaño real de cada archivo del árbol + la papelera (no el historial de versiones)
     · Bóveda: tamaño lógico (sin cifrar) de cada archivo
     · reservas: subidas en curso, subidas terminadas que aún no están en el árbol y contenidos en cuarentena
   Una subida reserva su espacio de forma atómica (BEGIN IMMEDIATE) antes de recibir cada tramo y lo conserva
   hasta que la operación del árbol la referencia; así ni varias subidas a la vez ni subir sin aplicar la operación
   permiten pasarse. Lo que nunca se enlaza pasa a cuarentena (24 h) y se borra 7 días después.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { db, BLOB_DIR } from "./db.mjs";

export const RES_TTL = 24 * 3600_000, QUARANTINE_TTL = 7 * 24 * 3600_000, STEP = 1048576;
db.exec(`CREATE TABLE IF NOT EXISTS upload_reservations (
  user_id TEXT NOT NULL, blob_id TEXT NOT NULL, reserved_bytes INTEGER NOT NULL, state TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, blob_id));`); // state: pending (llegando) | uploaded (sin enlazar) | quarantine

const fsUsed = (uid) => db.prepare("SELECT used FROM fs_state WHERE user_id = ?").get(uid)?.used || 0;
const vaultUsed = (uid) => { try { return db.prepare("SELECT COALESCE(SUM(size),0) s FROM vault_files WHERE user_id = ?").get(uid).s; } catch { return 0; } };
const resUsed = (uid, except = []) => {
  const rows = db.prepare("SELECT blob_id, reserved_bytes FROM upload_reservations WHERE user_id = ?").all(uid);
  return rows.reduce((s, r) => s + (except.includes(r.blob_id) ? 0 : r.reserved_bytes), 0);
};
/** todo lo que ocupa la cuenta, con reservas */
export const usage = (uid, { except = [] } = {}) => fsUsed(uid) + vaultUsed(uid) + resUsed(uid, except);
export const reservation = (uid, blobId) => db.prepare("SELECT * FROM upload_reservations WHERE user_id = ? AND blob_id = ?").get(uid, blobId) || null;

function tx(fn) { db.exec("BEGIN IMMEDIATE"); try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; } }

/** empieza una subida: deja la reserva en «pending» con `bytes` (lo declarado o el primer tramo). false = no cabe */
export function begin(uid, blobId, quota, bytes) {
  return tx(() => {
    const prev = reservation(uid, blobId);
    if (prev?.state === "pending" && Date.now() < prev.expires_at) return "busy"; // otra subida del mismo contenido sigue en curso
    // un reintento del mismo contenido reemplaza al anterior: se reserva solo lo nuevo (si falla, fs.mjs recupera la reserva anterior)
    if (usage(uid, { except: [blobId] }) + bytes > quota) return false;
    db.prepare(`INSERT INTO upload_reservations(user_id, blob_id, reserved_bytes, state, created_at, expires_at) VALUES(?,?,?,?,?,?)
      ON CONFLICT(user_id, blob_id) DO UPDATE SET reserved_bytes = excluded.reserved_bytes, state = 'pending', expires_at = excluded.expires_at`)
      .run(uid, blobId, bytes, "pending", Date.now(), Date.now() + 3600_000);
    return true;
  });
}
/** amplía una reserva en curso (subidas sin tamaño declarado). false = no cabe */
export function grow(uid, blobId, quota, extra) {
  return tx(() => {
    if (usage(uid) + extra > quota) return false;
    db.prepare("UPDATE upload_reservations SET reserved_bytes = reserved_bytes + ?, expires_at = ? WHERE user_id = ? AND blob_id = ? AND state = 'pending'").run(extra, Date.now() + 3600_000, uid, blobId);
    return true;
  });
}
/** la subida terminó: la reserva queda con el tamaño exacto hasta que el árbol (o la bóveda) la use */
export const finish = (uid, blobId, bytes) => db.prepare("UPDATE upload_reservations SET reserved_bytes = ?, state = 'uploaded', expires_at = ? WHERE user_id = ? AND blob_id = ?").run(bytes, Date.now() + RES_TTL, uid, blobId);
/** la subida falló o se canceló: si había una subida anterior terminada, se recupera; si no, se libera */
export function abort(uid, blobId, prevBytes = null) {
  if (prevBytes != null) db.prepare("UPDATE upload_reservations SET reserved_bytes = ?, state = 'uploaded', expires_at = ? WHERE user_id = ? AND blob_id = ?").run(prevBytes, Date.now() + RES_TTL, uid, blobId);
  else db.prepare("DELETE FROM upload_reservations WHERE user_id = ? AND blob_id = ?").run(uid, blobId);
}
/** el contenido ya forma parte del árbol o de la bóveda: su espacio pasa a contarse ahí */
export const release = (uid, blobIds) => { const st = db.prepare("DELETE FROM upload_reservations WHERE user_id = ? AND blob_id = ?"); for (const id of blobIds) st.run(uid, id); };

const qdir = (uid) => path.join(BLOB_DIR, uid, ".cuarentena");
/** si un contenido estaba en cuarentena y una operación lo vuelve a usar, regresa a su sitio */
export function rescue(uid, blobId) {
  const q = path.join(qdir(uid), blobId), p = path.join(BLOB_DIR, uid, blobId);
  if (fs.existsSync(q) && !fs.existsSync(p)) { try { fs.renameSync(q, p); return true; } catch {} }
  return false;
}

/** limpieza: temporales de subidas cortadas, reservas vencidas y cuarentena. isReferenced(uid, blobId) lo da fs.mjs */
export function sweep(isReferenced, { startup = false } = {}) {
  const t = Date.now(), out = { parts: 0, quarantined: 0, purged: 0, released: 0 };
  if (startup) { // un proceso anterior se cortó: sus subidas en curso no van a terminar
    for (const uid of fs.existsSync(BLOB_DIR) ? fs.readdirSync(BLOB_DIR) : []) {
      const d = path.join(BLOB_DIR, uid); let names = []; try { names = fs.readdirSync(d); } catch { continue; }
      for (const n of names) if (n.includes(".part-")) { try { fs.rmSync(path.join(d, n), { force: true }); out.parts++; } catch {} }
    }
    for (const r of db.prepare("SELECT * FROM upload_reservations WHERE state = 'pending'").all()) {
      const exists = fs.existsSync(path.join(BLOB_DIR, r.user_id, r.blob_id));
      if (exists && !isReferenced(r.user_id, r.blob_id)) db.prepare("UPDATE upload_reservations SET state = 'uploaded', expires_at = ? WHERE user_id = ? AND blob_id = ?").run(t + RES_TTL, r.user_id, r.blob_id);
      else release(r.user_id, [r.blob_id]);
    }
  }
  for (const r of db.prepare("SELECT * FROM upload_reservations WHERE expires_at < ?").all(t)) {
    if (r.blob_id.startsWith("vault:")) { release(r.user_id, [r.blob_id]); out.released++; continue; } // reservas de la bóveda: el archivo temporal ya se borró al fallar
    if (r.state === "pending") continue; // una subida muy larga sigue renovando su reserva
    if (isReferenced(r.user_id, r.blob_id)) { release(r.user_id, [r.blob_id]); out.released++; continue; }
    const p = path.join(BLOB_DIR, r.user_id, r.blob_id);
    if (r.state === "uploaded") {
      if (fs.existsSync(p)) { fs.mkdirSync(qdir(r.user_id), { recursive: true }); try { fs.renameSync(p, path.join(qdir(r.user_id), r.blob_id)); } catch {} }
      db.prepare("UPDATE upload_reservations SET state = 'quarantine', expires_at = ? WHERE user_id = ? AND blob_id = ?").run(t + QUARANTINE_TTL, r.user_id, r.blob_id); out.quarantined++;
    } else if (r.state === "quarantine") {
      try { fs.rmSync(path.join(qdir(r.user_id), r.blob_id), { force: true }); } catch {}
      release(r.user_id, [r.blob_id]); out.purged++;
    }
  }
  return out;
}
