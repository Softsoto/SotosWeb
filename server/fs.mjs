/* ============================================================
   Sotos OS — archivos en la nube: estado por usuario, operaciones, blobs, eventos
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { db, BLOB_DIR } from "./db.mjs";
import { fail, json, readJson } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { applyOp, folderSize, findNode, ROOT, DESKTOP } from "../web/src/os/tree-ops.js";
import { guardLocked, handleLocks } from "./candados.mjs";
import { HttpError } from "./http.mjs";
import * as cuota from "./cuota.mjs"; // reservas persistentes: ninguna subida se pasa de la cuota

const SAFE_ID = /^[a-z0-9]{6,40}$/i;
const MAX_FILE = Number(process.env.SOTOS_MAX_FILE_MB || 512) * 1024 * 1024;
const MEDIA_TYPES = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mkv: "video/x-matroska", mov: "video/quicktime", ogv: "video/ogg",
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", flac: "audio/flac",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif" };

const emptyState = () => ({ root: { id: ROOT, name: "Sotos Drive", type: "folder", children: [{ id: DESKTOP, name: "Escritorio", type: "folder", children: [], ctime: Date.now(), mtime: Date.now() }], ctime: Date.now(), mtime: Date.now() }, trash: [] });

/* ---------------- almacenamiento del árbol: una fila por archivo o carpeta ----------------
   Antes todo el árbol iba en un solo JSON (fs_state.json) que se reescribía entero en cada cambio.
   Ahora cada nodo es una fila de fs_nodes y un cambio solo escribe las filas que cambiaron.
   area 0 = el Drive; area 1 = la papelera (sus elementos de primer nivel tienen parent "#trash").
   El árbol de las cuentas activas queda en memoria, así leerlo no cuesta nada. */
db.exec(`CREATE TABLE IF NOT EXISTS fs_nodes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  area INTEGER NOT NULL, id TEXT NOT NULL, parent TEXT, pos INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL,
  PRIMARY KEY (user_id, area, id)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_fs_nodes_parent ON fs_nodes(user_id, area, parent, pos);`);
const TRASH = "#trash";
const cache = new Map(); // userId -> { version, state, rows: Map(clave -> fila tal como está en la base) }
const CACHE_MAX = 64;
const remember = (userId, entry) => { cache.delete(userId); cache.set(userId, entry); while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); return entry; };
/** filas de un estado: clave "area:id" -> { parent, pos, node, extra } (sin convertir a texto: eso solo se hace con lo que cambió) */
function flatten(state) {
  const rows = new Map();
  const put = (area, n, parent, pos, extra) => {
    const key = area + ":" + n.id; if (rows.has(key)) return; // un id repetido en la misma zona: gana el primero
    rows.set(key, { parent, pos, node: n, extra });
    (n.children || []).forEach((c, i) => put(area, c, n.id, i));
  };
  put(0, state.root, null, 0, null);
  state.trash.forEach((t, i) => put(1, t.node, TRASH, i, { _from: t.from ?? null, _at: t.at ?? null }));
  return rows;
}
const rowData = (r) => { const { children, ...meta } = r.node; return JSON.stringify(children ? { ...meta, ...r.extra, _f: 1 } : { ...meta, ...r.extra }); };
const sameVal = (a, b) => a === b || (a && b && typeof a === "object" && typeof b === "object" && JSON.stringify(a) === JSON.stringify(b));
/** ¿la fila cambió? comparación superficial de los campos del nodo (sin sus hijos) */
function sameRow(a, b) {
  if (!a || a.parent !== b.parent || a.pos !== b.pos || !!a.node.children !== !!b.node.children || !sameVal(a.extra, b.extra)) return false;
  if (a.node === b.node) return true;
  let n = 0;
  for (const k in b.node) { if (k === "children") continue; n++; if (!sameVal(a.node[k], b.node[k])) return false; }
  for (const k in a.node) if (k !== "children") n--;
  return n === 0;
}
function unflatten(list) {
  const byArea = [new Map(), new Map()], kids = [new Map(), new Map()];
  for (const r of list) {
    const d = JSON.parse(r.data), { _f, _from, _at, ...meta } = d, node = _f ? { ...meta, children: [] } : meta;
    byArea[r.area].set(r.id, { node, parent: r.parent, pos: r.pos, from: _from, at: _at });
    if (!kids[r.area].has(r.parent)) kids[r.area].set(r.parent, []);
    kids[r.area].get(r.parent).push(r.id);
  }
  for (const a of [0, 1]) for (const [pid, ids] of kids[a]) {
    const p = byArea[a].get(pid)?.node; if (!p || !p.children) continue;
    p.children = ids.map(id => byArea[a].get(id)).sort((x, y) => x.pos - y.pos).map(e => e.node);
  }
  const rootE = [...byArea[0].values()].find(e => e.parent === null);
  const trash = (kids[1].get(TRASH) || []).map(id => byArea[1].get(id)).sort((x, y) => x.pos - y.pos).map(e => ({ node: e.node, from: e.from, at: e.at }));
  return { root: rootE ? rootE.node : emptyState().root, trash };
}
/** escribe solo las filas nuevas o cambiadas y borra las que ya no están; devuelve las filas actuales */
function writeRows(userId, prev, rows) {
  const up = db.prepare("INSERT INTO fs_nodes(user_id,area,id,parent,pos,data) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,area,id) DO UPDATE SET parent=excluded.parent, pos=excluded.pos, data=excluded.data");
  const del = db.prepare("DELETE FROM fs_nodes WHERE user_id = ? AND area = ? AND id = ?");
  for (const [k, r] of rows) if (!sameRow(prev.get(k), r)) { const i = k.indexOf(":"); up.run(userId, Number(k.slice(0, i)), k.slice(i + 1), r.parent, r.pos, rowData(r)); }
  for (const k of prev.keys()) if (!rows.has(k)) { const i = k.indexOf(":"); del.run(userId, Number(k.slice(0, i)), k.slice(i + 1)); }
  // se guarda una copia superficial de cada nodo: si alguien cambia un nodo del árbol en memoria, la próxima comparación lo nota
  const snap = new Map(); for (const [k, r] of rows) snap.set(k, { ...r, node: { ...r.node } });
  return snap;
}function inTx(fn) { db.exec("BEGIN IMMEDIATE"); try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; } }

export function loadState(userId) {
  const hit = cache.get(userId);
  if (hit) { remember(userId, hit); return { version: hit.version, state: hit.state, fresh: false }; }
  const row = db.prepare("SELECT version, json FROM fs_state WHERE user_id = ?").get(userId);
  if (!row) return { version: 0, state: emptyState(), fresh: true };
  if (row.json) { // cuenta todavía en el formato antiguo: se pasa a filas una sola vez
    const state = JSON.parse(row.json);
    const rows = inTx(() => { db.prepare("DELETE FROM fs_nodes WHERE user_id = ?").run(userId); const r = writeRows(userId, new Map(), flatten(state)); db.prepare("UPDATE fs_state SET json = '' WHERE user_id = ?").run(userId); return r; });
    remember(userId, { version: row.version, state, rows });
    return { version: row.version, state, fresh: false };
  }
  const list = db.prepare("SELECT area, id, parent, pos, data FROM fs_nodes WHERE user_id = ?").all(userId);
  const state = unflatten(list);
  const snap = new Map(); for (const [k, r] of flatten(state)) snap.set(k, { ...r, node: { ...r.node } });
  remember(userId, { version: row.version, state, rows: snap });
  return { version: row.version, state, fresh: false };
}
const usedOf = (state) => folderSize(state.root) + state.trash.reduce((s, t) => s + folderSize(t.node), 0);
function saveState(userId, version, state) {
  const used = usedOf(state), prev = cache.get(userId)?.rows || new Map(db.prepare("SELECT area, id FROM fs_nodes WHERE user_id = ?").all(userId).map(r => [r.area + ":" + r.id, null]));
  const rows = inTx(() => {
    db.prepare("INSERT INTO fs_state(user_id,version,json,used) VALUES(?,?,'',?) ON CONFLICT(user_id) DO UPDATE SET version=excluded.version, json='', used=excluded.used").run(userId, version, used);
    return writeRows(userId, prev, flatten(state));
  });
  remember(userId, { version, state, rows });
}
/** olvida el árbol en memoria (pruebas, o si otro proceso tocó la base) */
export const forgetState = (userId) => { if (userId) cache.delete(userId); else cache.clear(); };

/* ---------------- versiones (como getVersions de inevio) ----------------
   Antes de sobrescribir un contenido se guarda el anterior en versions/<usuario>/<id>/<marca>.
   Cambios seguidos (menos de 5 min) se agrupan en una sola versión; se guardan hasta 30. */
const VERSION_DIR = path.join(BLOB_DIR, "_versions");
const MAX_VERSIONS = 30, GROUP_MS = 5 * 60_000;
const vdir = (userId, id) => { blobPath(userId, id); return path.join(VERSION_DIR, userId, id); };
export function snapshotVersion(userId, id) {
  const cur = blobPath(userId, id); if (!fs.existsSync(cur)) return;
  const dir = vdir(userId, id); fs.mkdirSync(dir, { recursive: true });
  const list = fs.readdirSync(dir).filter(f => /^\d+$/.test(f)).sort();
  const last = list[list.length - 1];
  if (last && Date.now() - Number(last) < GROUP_MS) return; // ya hay una versión reciente de esta tanda de cambios
  fs.copyFileSync(cur, path.join(dir, String(Date.now())));
  for (const old of list.slice(0, Math.max(0, list.length + 1 - MAX_VERSIONS))) fs.rmSync(path.join(dir, old), { force: true });
}
export function listVersions(userId, id) {
  const dir = vdir(userId, id); if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => /^\d+$/.test(f)).sort().reverse().map(f => ({ at: Number(f), size: fs.statSync(path.join(dir, f)).size }));
}

export const blobPath = (userId, id) => {
  if (!SAFE_ID.test(id) || !SAFE_ID.test(userId)) fail(400, "Identificador no válido");
  return path.join(BLOB_DIR, userId, id);
};

/* ---------------- eventos en vivo (SSE) por usuario ---------------- */
const listeners = new Map(); // userId -> Set(res)
/* presencia: conectado = al menos una pestaña con eventos abiertos */
export const isOnline = (userId) => (listeners.get(userId)?.size || 0) > 0;
let presenceHook = null;
export const onPresence = (fn) => { presenceHook = fn; };
export function notify(userId, event, data) {
  for (const res of listeners.get(userId) || []) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
function events(req, res, user) {
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive", "x-accel-buffering": "no" });
  res.write(`event: hello\ndata: ${JSON.stringify({ version: loadState(user.id).version })}\n\n`);
  if (!listeners.has(user.id)) listeners.set(user.id, new Set());
  const was = isOnline(user.id);
  listeners.get(user.id).add(res);
  if (!was) presenceHook?.(user.id, true);
  const ping = setInterval(() => res.write(": ping\n\n"), 25_000);
  req.on("close", () => { clearInterval(ping); listeners.get(user.id)?.delete(res); if (!isOnline(user.id)) presenceHook?.(user.id, false); });
}

/* ---------------- aplicar operaciones (también lo usa ONLYOFFICE) ---------------- */
const fsChange = new Set(); // otros módulos que reaccionan a cambios (biblioteca multimedia)
export const onFsChange = (fn) => fsChange.add(fn);
/** busca un nodo en el árbol y en la papelera */
function nodeAnywhere(state, id) {
  const go = (n) => { if (n.id === id) return n; for (const c of n.children || []) { const x = go(c); if (x) return x; } return null; };
  return go(state.root) || state.trash.map(t => go(t.node)).find(Boolean) || null;
}
const fileIds = (n, out = []) => { if (!n) return out; if (n.children) n.children.forEach(c => fileIds(c, out)); else if (n.id) out.push(n.id); return out; };
const diskSize = (userId, id) => { try { return fs.statSync(blobPath(userId, id)).size; } catch { return null; } };
/** aplica operaciones al árbol. Con opts.quota, rechaza (507) lo que haría pasar la cuenta de su cuota (p. ej. copiar).
   Los tamaños de los archivos con contenido en el servidor salen del disco, no de lo que diga el navegador. */
export function applyOps(userId, ops, origin, opts = {}) {
  let { version, state } = loadState(userId);
  const before = usedOf(state), copies = [], deletes = [], touched = new Set();
  for (const op of ops) {
    const r = applyOp(state, op);
    state = { root: r.root, trash: r.trash };
    copies.push(...r.effects.copyBlobs); deletes.push(...r.effects.deleteBlobs);
    if (op.t === "write" && typeof op.id === "string") touched.add(op.id);
    if (op.t === "create" && op.node) fileIds(op.node).forEach(id => touched.add(id));
    if (op.t === "replace") { fileIds(state.root).forEach(id => touched.add(id)); state.trash.forEach(t => fileIds(t.node).forEach(id => touched.add(id))); }
  }
  // índice de todos los nodos (Drive y papelera) una sola vez: buscarlos uno por uno recorría el árbol entero por cada archivo
  const all = new Map(); const idx = (n) => { if (!all.has(n.id)) all.set(n.id, n); (n.children || []).forEach(idx); };
  idx(state.root); state.trash.forEach(t => idx(t.node));
  for (const { from, to } of copies) { // una copia mide lo que mide su original en el disco (no lo que diga el navegador)
    try { const n = all.get(to), sz = SAFE_ID.test(from) ? diskSize(userId, from) : null; if (n && !n.children && sz != null) n.size = sz; } catch {}
  }
  for (const id of touched) { // el contenido real manda
    try { if (!SAFE_ID.test(id)) continue; cuota.rescue(userId, id); const n = all.get(id), sz = diskSize(userId, id); if (n && !n.children && sz != null) n.size = sz; } catch {}
  }
  if (opts.quota != null) {
    const after = usedOf(state);
    const rest = cuota.usage(userId, { except: [...touched] }) - (db.prepare("SELECT used FROM fs_state WHERE user_id = ?").get(userId)?.used || 0); // bóveda + otras reservas
    if (after > before && after + rest > opts.quota)
      throw new HttpError(507, "No queda espacio en tu cuenta");
  }
  for (const { from, to } of copies) { try { const s = blobPath(userId, from); if (fs.existsSync(s)) fs.copyFileSync(s, blobPath(userId, to)); } catch {} }
  for (const id of deletes) { try { fs.rmSync(blobPath(userId, id), { force: true }); } catch {} }
  version++;
  saveState(userId, version, state);
  cuota.release(userId, [...touched].filter(id => all.has(id))); // ya cuentan en el árbol
  notify(userId, "fs", { version, origin });
  for (const fn of fsChange) try { fn(userId, ops); } catch {}
  return version;
}

/** ninguna operación puede tocar lo que hay dentro de una carpeta con contraseña cerrada */
function guardOps(uid, ops, req) {
  for (const op of ops) {
    if (op.t === "replace") { if (db.prepare("SELECT 1 FROM folder_locks WHERE user_id = ? LIMIT 1").get(uid)) fail(423, "Tienes carpetas con contraseña: no se puede reemplazar todo el Drive"); continue; }
    const ids = [op.parent, op.id, op.dest, ...(op.ids || []), ...(op.blobs || []).map(b => b && b.from)].filter(x => typeof x === "string");
    for (const id of ids) guardLocked(uid, id, req);
  }
}

export async function handleFs(req, res, parts) {
  const user = requireUser(req);
  const [kind, id] = parts;

  if (kind === "events") return events(req, res, user);
  if (kind === "locks") return handleLocks(req, res, parts.slice(1), user);
  if ((kind === "blob" || kind === "versions") && id) guardLocked(user.id, id, req);

  if (kind === "state" && req.method === "GET") {
    const { version, state, fresh } = loadState(user.id);
    const used = db.prepare("SELECT used FROM fs_state WHERE user_id = ?").get(user.id)?.used || 0;
    return json(res, 200, { version, state, fresh, used, quota: user.quota });
  }
  if (kind === "ops" && req.method === "POST") {
    const { ops, origin } = await readJson(req, 8 * 1024 * 1024);
    if (!Array.isArray(ops) || ops.length > 500) fail(400, "Operaciones no válidas");
    guardOps(user.id, ops, req);
    let version;
    try { version = applyOps(user.id, ops, String(origin || "").slice(0, 40), { quota: user.quota }); }
    catch (e) { if (e.status) throw e; fail(400, e.message); }
    return json(res, 200, { version });
  }
  if (kind === "versions" && id) {
    if (!userNode(user.id, id)) fail(404, "Archivo no encontrado");
    const at = parts[2], action = parts[3];
    if (!at && req.method === "GET") return json(res, 200, { items: listVersions(user.id, id) });
    if (!/^\d+$/.test(at || "")) fail(400, "Versión no válida");
    const vp = path.join(vdir(user.id, id), at); if (!fs.existsSync(vp)) fail(404, "Esa versión ya no existe");
    if (!action && req.method === "GET") { const st = fs.statSync(vp); res.writeHead(200, { "content-type": "application/octet-stream", "content-length": st.size, "cache-control": "private, no-store" }); return pipeline(fs.createReadStream(vp), res); }
    if (action === "restore" && req.method === "POST") {
      const cur = blobPath(user.id, id);
      // lo actual también queda como versión, por si te arrepientes
      if (fs.existsSync(cur)) { const dir = vdir(user.id, id); fs.copyFileSync(cur, path.join(dir, String(Date.now()))); }
      fs.copyFileSync(vp, cur);
      const size = fs.statSync(cur).size;
      const version = applyOps(user.id, [{ t: "write", id, size, mtime: Date.now() }], "versions");
      return json(res, 200, { ok: true, size, version });
    }
  }
  if (kind === "blob" && id) {
    const p = blobPath(user.id, id);
    if (req.method === "GET") {
      if (!fs.existsSync(p)) fail(404, "Contenido no encontrado");
      const st = fs.statSync(p); const name = userNode(user.id, id)?.name || "archivo";
      // tipo real solo para medios (para reproducir por partes); lo demás sigue como binario, así nada se interpreta como página
      const ext = (name.split(".").pop() || "").toLowerCase();
      const type = MEDIA_TYPES[ext] || "application/octet-stream";
      const url = new URL(req.url, "http://x");
      const base = { "content-type": type, "accept-ranges": "bytes", "x-content-type-options": "nosniff", "cache-control": "private, max-age=31536000, immutable",
        ...(url.searchParams.has("dl") ? { "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}` } : {}) };
      const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
      if (m && (m[1] || m[2])) { // descarga por partes: el video empieza sin bajarse entero y se puede adelantar
        let start = m[1] ? Number(m[1]) : Math.max(0, st.size - Number(m[2])), end = m[1] && m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
        if (start >= st.size || start > end) { res.writeHead(416, { "content-range": `bytes */${st.size}` }); return res.end(); }
        res.writeHead(206, { ...base, "content-range": `bytes ${start}-${end}/${st.size}`, "content-length": end - start + 1 });
        return pipeline(fs.createReadStream(p, { start, end }), res).catch(() => {});
      }
      res.writeHead(200, { ...base, "content-length": st.size });
      return pipeline(fs.createReadStream(p), res).catch(() => {});
    }
    if (req.method === "PUT") {
      const len = Number(req.headers["content-length"] || 0);
      if (len > MAX_FILE) fail(413, `El archivo supera el máximo de ${MAX_FILE / 1048576} MB`);
      // RESERVA: el espacio se aparta de forma atómica antes de recibir cada tramo y sigue apartado hasta que la
      // operación del árbol use este contenido (o vence y pasa a cuarentena). Si el archivo ya está en el árbol,
      // ahí ya cuenta su tamaño actual: la reserva solo cubre lo que crece.
      const node = userNode(user.id, id), credit = node && !node.children ? Math.max(0, Number(node.size) || 0) : 0;
      const prev = cuota.reservation(user.id, id), prevBytes = prev && prev.state === "uploaded" ? prev.reserved_bytes : null;
      let reserved = Math.max(0, len - credit);
      const ok = cuota.begin(user.id, id, user.quota, reserved);
      if (ok === "busy") fail(409, "Este archivo ya se está subiendo");
      if (!ok) fail(507, "No queda espacio en tu cuenta");
      fs.mkdirSync(path.dirname(p), { recursive: true });
      try { snapshotVersion(user.id, id); } catch {} // el contenido anterior pasa al historial
      const tmp = p + ".part-" + process.pid + "-" + Math.random().toString(36).slice(2, 8);
      let n = 0;
      try {
        await pipeline(req, async function* (src) { for await (const c of src) {
          n += c.length;
          if (n > MAX_FILE) throw Object.assign(new Error("too big"), { status: 413 });
          const need = Math.max(0, n - credit);
          if (need > reserved) { const more = Math.max(cuota.STEP, need - reserved); if (!cuota.grow(user.id, id, user.quota, more)) throw Object.assign(new Error("quota"), { status: 507 }); reserved += more; }
          yield c; } }, fs.createWriteStream(tmp));
        fs.renameSync(tmp, p);
        cuota.finish(user.id, id, Math.max(0, n - credit));
      } catch (e) {
        fs.rmSync(tmp, { force: true }); cuota.abort(user.id, id, prevBytes);
        if (e.status === 413) fail(413, "Archivo demasiado grande"); if (e.status === 507) fail(507, "No queda espacio en tu cuenta"); throw e;
      }
      return json(res, 200, { ok: true, size: n });
    }
  }
  fail(404, "No encontrado");
}

/** nodo de un usuario (para compartir / ONLYOFFICE) */
export const userNode = (userId, nodeId) => findNode(loadState(userId).state, nodeId);

/* limpieza de reservas: al arrancar (subidas cortadas por un reinicio) y cada hora. Un contenido que nunca se enlazó
   pasa a cuarentena; si el árbol lo usa pero su tamaño quedó viejo, se corrige (nada queda sin contar). */
function reconcile(userId, blobId) {
  let st; try { st = loadState(userId).state; } catch { return false; }
  const n = nodeAnywhere(st, blobId); if (!n) return false;
  const sz = diskSize(userId, blobId);
  if (sz != null && sz !== n.size) { try { applyOps(userId, [{ t: "write", id: blobId, size: sz, mtime: n.mtime }], "cuota"); } catch {} }
  return true;
}
export const sweepUploads = (opts) => cuota.sweep(reconcile, opts);
try { sweepUploads({ startup: true }); } catch (e) { console.error("[cuota] limpieza inicial:", e.message); }
setInterval(() => { try { sweepUploads(); } catch {} }, 3600_000).unref();
