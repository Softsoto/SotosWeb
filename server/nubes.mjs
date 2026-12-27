/* ============================================================
   Sotos — nubes conectadas: Google Drive, OneDrive, Dropbox, Box, pCloud, MEGA, WebDAV/Nextcloud,
   S3, SFTP… a través de rclone (MIT). Cada cuenta de Sotos tiene sus propias conexiones en
   DATA/nubes/<cuenta>.conf (permisos 600); Sotos solo llama a rclone con rutas que él arma.
     GET    /api/nubes                         { available, types, remotes }
     POST   /api/nubes/auth/start {type}       autorización OAuth -> { job, url }
     GET    /api/nubes/auth/:job               estado
     POST   /api/nubes/auth/:job/paste {url}   si la página final no cargó (Sotos en otro equipo)
     POST   /api/nubes {name, type, job? | fields}  crea la conexión
     DELETE /api/nubes/:id
     GET    /api/nubes/:id/ls?path=            lista una carpeta
     GET    /api/nubes/:id/file?path=          descarga / vista previa
     POST   /api/nubes/:id/import {items, dest}  de la nube a Sotos Drive
     POST   /api/nubes/:id/export {ids, path}    de Sotos Drive a la nube
     POST   /api/nubes/:id/mkdir {path} · POST /api/nubes/:id/delete {path, dir}
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { db, now, DATA_DIR } from "./db.mjs";
import { fail, json, readJson, rateLimit, HttpError } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { buscarSeguro } from "./red.mjs";
import { loadState, applyOps, blobPath, userNode, notify } from "./fs.mjs";
import { guardLocked } from "./candados.mjs";
import { typeOf, newId, quotaOf, MAX_FILE } from "./dav.mjs";
import { findNode } from "../web/src/os/tree-ops.js";

db.exec(`CREATE TABLE IF NOT EXISTS cloud_remotes (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, type TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_cloud_user ON cloud_remotes(user_id);`);
const CONF_DIR = path.join(DATA_DIR, "nubes");

/* tipos admitidos (nunca "local", "alias", "union"…: darían acceso al disco del servidor) */
export const TYPES = {
  drive:    { name: "Google Drive", oauth: true, icon: "add_to_drive", extra: { scope: "drive" } },
  onedrive: { name: "OneDrive", oauth: true, icon: "cloud" },
  dropbox:  { name: "Dropbox", oauth: true, icon: "inventory_2" },
  box:      { name: "Box", oauth: true, icon: "package_2" },
  pcloud:   { name: "pCloud", oauth: true, icon: "cloud_circle" },
  mega:     { name: "MEGA", fields: [["user", "Correo"], ["pass", "Contraseña", "secret"]], icon: "cloud_sync" },
  webdav:   { name: "WebDAV / Nextcloud", fields: [["url", "Dirección (https://…/remote.php/dav/files/usuario)"], ["vendor", "Tipo", "choice", ["nextcloud", "owncloud", "sharepoint", "other"]], ["user", "Usuario"], ["pass", "Contraseña", "secret"]], icon: "dns", host: "url" },
  s3:       { name: "S3 / compatible", fields: [["provider", "Proveedor", "choice", ["AWS", "Cloudflare", "Wasabi", "Backblaze", "Minio", "Other"]], ["access_key_id", "Access key"], ["secret_access_key", "Secret key", "secret"], ["region", "Región", "optional"], ["endpoint", "Endpoint", "optional"]], icon: "database", host: "endpoint" },
  sftp:     { name: "SFTP", fields: [["host", "Servidor"], ["port", "Puerto", "optional"], ["user", "Usuario"], ["pass", "Contraseña", "secret"]], icon: "terminal", host: "host" },
  ftp:      { name: "FTP", fields: [["host", "Servidor"], ["port", "Puerto", "optional"], ["user", "Usuario"], ["pass", "Contraseña", "secret"]], icon: "lan", host: "host" },
};

/* ---------- rclone ---------- */
let binCache;
export function rcloneBin() {
  if (binCache !== undefined) return binCache;
  const cands = [process.env.RCLONE_BIN].filter(Boolean);
  const exe = process.platform === "win32" ? "rclone.exe" : "rclone";
  for (const d of (process.env.PATH || "").split(path.delimiter)) if (d) cands.push(path.join(d, exe));
  if (process.platform === "win32") {
    const la = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    cands.push(path.join(la, "Microsoft", "WinGet", "Links", exe));
    try { const pk = path.join(la, "Microsoft", "WinGet", "Packages"); for (const d of fs.readdirSync(pk).filter(d => /^Rclone\.Rclone/i.test(d))) for (const s of fs.readdirSync(path.join(pk, d))) cands.push(path.join(pk, d, s, exe)); } catch {}
  } else cands.push("/usr/bin/rclone", "/usr/local/bin/rclone");
  for (const c of cands) { try { if (fs.statSync(c).isFile()) { execFileSync(c, ["version"], { timeout: 8000, stdio: "ignore" }); return (binCache = c); } } catch {} }
  return (binCache = null);
}
export const _resetBin = () => { binCache = undefined; };
const confOf = (uid) => { fs.mkdirSync(CONF_DIR, { recursive: true }); const f = path.join(CONF_DIR, uid + ".conf"); if (!fs.existsSync(f)) fs.writeFileSync(f, "", { mode: 0o600 }); return f; };
const rname = (id) => "n" + id;
/** ejecuta rclone con la configuración de la cuenta; resuelve { out } o lanza con el mensaje de rclone */
function rc(uid, args, { timeout = 120_000, input, onStdout } = {}) {
  const bin = rcloneBin(); if (!bin) fail(503, "rclone no está instalado en el servidor");
  return new Promise((ok, bad) => {
    const p = spawn(bin, ["--config", confOf(uid), "--low-level-retries", "3", "--retries", "1", ...args], { stdio: [input ? "pipe" : "ignore", "pipe", "pipe"], env: { ...process.env, RCLONE_CONFIG_PASS: "" } });
    const out = [], err = []; let size = 0;
    let stopped = null;
    p.stdout.on("data", d => { if (stopped) return; if (onStdout) { const r = onStdout(d); if (r instanceof Error) { stopped = r; p.kill(); } return; } size += d.length; if (size < 64 * 1024 * 1024) out.push(d); });
    p.stderr.on("data", d => err.push(d));
    const t = setTimeout(() => { p.kill(); bad(new HttpError(504, "La nube tardó demasiado en responder")); }, timeout);
    p.on("error", e => { clearTimeout(t); bad(e); });
    p.on("close", code => { clearTimeout(t); if (stopped) return bad(stopped); if (code === 0) return ok({ out: Buffer.concat(out) });
      const msg = Buffer.concat(err).toString("utf8").split("\n").filter(l => /ERROR|Failed|error/i.test(l)).pop() || Buffer.concat(err).toString("utf8").trim().split("\n").pop() || "rclone falló";
      bad(new HttpError(502, niceRcErr(msg))); });
    if (input) { input.pipe(p.stdin); p.stdin.on("error", () => {}); }
  });
}
const niceRcErr = (raw) => {
  const m = String(raw).replace(/^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d \w+\s*:\s*/, "").replace(/^.*?(ERROR|NOTICE|CRITICAL)\s*:\s*/, "").replace(/^Failed to create file system for "[^"]*":\s*/, "");
  return /directory not found|object not found|not found/i.test(m) ? "No se encontró en la nube" : /token|oauth|invalid_grant|unauthor|401/i.test(m) ? "La nube rechazó el acceso. Vuelve a conectarla." :
    /quota|storage.*full|insufficient/i.test(m) ? "La nube no tiene espacio" : m.slice(0, 300);
};

/** ruta dentro de la nube: sin «..», sin barras repetidas */
const cleanPath = (p) => { const segs = String(p || "").replace(/\\/g, "/").split("/").filter(s => s && s !== "."); if (segs.some(s => s === "..")) fail(400, "Ruta no válida"); return segs.join("/"); };
const target = (id, p) => `${rname(id)}:${cleanPath(p)}`;
const remoteOf = (uid, id) => { const r = db.prepare("SELECT * FROM cloud_remotes WHERE id = ? AND user_id = ?").get(String(id || ""), uid); if (!r) fail(404, "Esa nube no está conectada"); return r; };
/** ¿el servidor indicado es de la red interna? Usa el mismo filtro que el resto de Sotos (IPv6 que esconden IPv4,
 *  CGNAT, IP en decimal…) y además pregunta al DNS: un nombre público que apunta a 127.0.0.1 también cuenta como interno */
const hostOf = (h) => { h = String(h || "").trim(); try { if (/^[a-z][a-z0-9+.-]*:\/\//i.test(h)) return new URL(h).hostname.replace(/^\[|\]$/g, ""); } catch { return ""; }
  if (/^\[[^\]]+\]/.test(h)) return h.slice(1, h.indexOf("]")); return (h.match(/:/g) || []).length > 1 ? h : h.split(":")[0]; };
const privateHost = async (h) => { const host = hostOf(h); if (!host) return true; try { await buscarSeguro(host); return false; } catch (e) { return e.code !== "dns"; } };

/* ---------- autorización OAuth con «rclone authorize» (un solo pedido a la vez: usa el puerto 53682) ---------- */
const jobs = new Map(); let slot = null;
function killJob(j) { try { j.proc?.kill(); } catch {} if (slot === j.id) slot = null; }
setInterval(() => { for (const j of jobs.values()) if (now() - j.created > 15 * 60_000) { killJob(j); jobs.delete(j.id); } }, 60_000).unref();
async function authStart(uid, type) {
  if (!TYPES[type]?.oauth) fail(400, "Esa nube no se conecta con autorización");
  const bin = rcloneBin(); if (!bin) fail(503, "rclone no está instalado en el servidor");
  if (slot) { const o = jobs.get(slot); if (o && o.user === uid) { killJob(o); jobs.delete(o.id); } else if (o && now() - o.created < 10 * 60_000) fail(409, "Otra persona está conectando una nube en este momento. Prueba en unos minutos."); else if (o) { killJob(o); jobs.delete(o.id); } }
  const j = { id: crypto.randomBytes(12).toString("hex"), user: uid, type, created: now(), out: "", token: null, error: null, url: null };
  jobs.set(j.id, j); slot = j.id;
  j.proc = spawn(bin, ["authorize", type, "--auth-no-open-browser"], { stdio: ["ignore", "pipe", "pipe"] });
  const local = await new Promise((ok, bad) => {
    const onData = (d) => { j.out += d; const m = /http:\/\/127\.0\.0\.1:53682\/auth\?state=[\w-]+/.exec(j.out); if (m) ok(m[0]); };
    j.proc.stdout.on("data", d => { onData(d); const t = /--->\s*(\{[\s\S]*?\})\s*<---/.exec(j.out); if (t && !j.token) { try { j.token = JSON.parse(t[1]); } catch { j.token = t[1]; } } });
    j.proc.stderr.on("data", onData);
    j.proc.on("close", (code) => { if (slot === j.id) slot = null; if (!j.token) j.error = j.error || (/address already in use|bind/i.test(j.out) ? "El puerto 53682 del servidor está ocupado" : "La autorización se cerró sin terminar"); bad(new Error(j.error)); });
    setTimeout(() => bad(new Error("rclone no respondió")), 15000);
  }).catch(e => { killJob(j); jobs.delete(j.id); fail(502, e.message); });
  const r = await fetch(local, { redirect: "manual" }).catch(() => null);
  const prov = r && r.headers.get("location");
  if (!prov || !/^https:\/\//.test(prov)) { killJob(j); jobs.delete(j.id); fail(502, "No se pudo preparar la autorización"); }
  j.url = prov; return j;
}
const jobView = (j) => ({ job: j.id, type: j.type, url: j.url, done: !!j.token, error: j.token ? null : j.error });

/* ---------- crear una conexión ---------- */
async function onedriveDrive(token) { // OneDrive pide qué unidad usar: la principal de la cuenta
  const at = typeof token === "object" ? token.access_token : JSON.parse(token).access_token;
  const r = await fetch("https://graph.microsoft.com/v1.0/me/drive", { headers: { authorization: "Bearer " + at }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r?.ok) fail(502, "OneDrive no respondió con tu unidad");
  const d = await r.json(); return { drive_id: d.id, drive_type: d.driveType };
}
async function createRemote(u, body) {
  const type = String(body.type || ""), t = TYPES[type]; if (!t) fail(400, "Tipo de nube no admitido");
  const name = String(body.name || t.name).replace(/\s+/g, " ").trim().slice(0, 60) || t.name;
  if (db.prepare("SELECT COUNT(*) n FROM cloud_remotes WHERE user_id = ?").get(u.id).n >= 20) fail(409, "Puedes conectar hasta 20 nubes");
  const kv = { ...(t.extra || {}) };
  if (t.oauth) {
    const j = jobs.get(String(body.job || "")); if (!j || j.user !== u.id || j.type !== type) fail(400, "Primero autoriza la nube");
    if (!j.token) fail(409, j.error || "La autorización aún no termina");
    kv.token = typeof j.token === "string" ? j.token : JSON.stringify(j.token);
    if (type === "onedrive") Object.assign(kv, await onedriveDrive(j.token));
    jobs.delete(j.id);
  } else {
    const f = body.fields || {};
    for (const [k, , kind, choices] of t.fields) {
      const v = String(f[k] ?? "").trim();
      if (!v) { if (kind === "optional") continue; fail(400, `Falta: ${t.fields.find(x => x[0] === k)[1]}`); }
      if (kind === "choice" && !choices.includes(v)) fail(400, "Opción no válida");
      if (v.length > 2000 || /[\r\n]/.test(v)) fail(400, "Valor no válido");
      kv[k] = v;
    }
    if (t.host && kv[t.host] && u.role !== "admin" && await privateHost(kv[t.host])) fail(403, "Solo el administrador puede conectar servidores de la red interna");
    if (type === "webdav" && !/^https?:\/\//.test(kv.url)) fail(400, "La dirección debe empezar por https://");
  }
  const id = crypto.randomBytes(8).toString("hex");
  // «--» corta las opciones: nada de lo que escriba la persona (p. ej. «--log-file=…») llega a rclone como opción
  const args = ["config", "create", "--non-interactive", "--obscure", "--", rname(id), type, ...Object.entries(kv).flatMap(([k, v]) => [k, v])];
  const r = await rc(u.id, args, { timeout: 60_000 }).catch(e => fail(502, "No se pudo crear la conexión: " + e.message));
  try { const st = JSON.parse(r.out.toString() || "{}"); if (st.State && st.Option) { await rc(u.id, ["config", "delete", rname(id)]).catch(() => {}); fail(400, "La nube pidió más datos: " + (st.Option.Help || st.Option.Name || "").split("\n")[0]); } } catch (e) { if (e.status) throw e; }
  // comprobar que de verdad entra
  try { await rc(u.id, ["lsjson", rname(id) + ":", "--max-depth", "1", "--dirs-only"], { timeout: 60_000 }); }
  catch (e) { await rc(u.id, ["config", "delete", rname(id)]).catch(() => {}); fail(e.status || 502, "La nube no aceptó la conexión: " + e.message); }
  db.prepare("INSERT INTO cloud_remotes(id,user_id,name,type,created) VALUES(?,?,?,?,?)").run(id, u.id, name, type, now());
  return { id, name, type };
}

/* ---------- de la nube a Sotos ---------- */
const MIME = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav", txt: "text/plain; charset=utf-8" };
async function importItems(u, r, items, destId, req) {
  const st = loadState(u.id).state, dest = destId ? findNode({ root: st.root, trash: [] }, destId) : null;
  const folder = dest?.children ? dest : (st.root.children || []).find(c => c.children && c.name === "De la nube") || null;
  if (folder) guardLocked(u.id, folder.id, req);
  // lista de archivos a traer (las carpetas se recorren enteras)
  const files = [];
  for (const it of items.slice(0, 200)) {
    const p = cleanPath(it.path);
    if (it.dir) {
      const list = JSON.parse((await rc(u.id, ["lsjson", target(r.id, p), "-R", "--files-only", "--no-mimetype"], { timeout: 300_000 })).out.toString() || "[]");
      for (const f of list) files.push({ src: p + "/" + f.Path, rel: [p.split("/").pop(), ...f.Path.split("/")], size: f.Size, mtime: Date.parse(f.ModTime) || now() });
    } else files.push({ src: p, rel: [p.split("/").pop()], size: Number(it.size) || 0, mtime: Date.parse(it.mtime) || now() });
    if (files.length > 5000) fail(413, "Son demasiados archivos de una vez (máximo 5000)");
  }
  const total = files.reduce((s, f) => s + (f.size > 0 ? f.size : 0), 0);
  const { quota, used } = quotaOf(u.id); let room = quota ? quota - used : Infinity; if (quota && used + total > quota) fail(507, `No queda espacio en tu cuenta: hacen falta ${Math.ceil(total / 1048576)} MB`);
  if (files.some(f => f.size > MAX_FILE)) fail(413, `Hay archivos de más de ${MAX_FILE / 1048576} MB`);
  const done = [], t = now(), roots = [], dirs = new Map();
  const dirFor = (rel) => { // carpetas intermedias
    let parent = null, key = "";
    for (const seg of rel.slice(0, -1)) { key += "/" + seg; if (!dirs.has(key)) { const n = { id: newId(), name: seg, type: "folder", children: [], ctime: t, mtime: t }; dirs.set(key, n); (parent ? parent.children : roots).push(n); } parent = dirs.get(key); }
    return parent;
  };
  try {
    let copied = 0, bytes = 0, last = 0;
    for (const f of files) {
      const id = newId(), dst = blobPath(u.id, id); fs.mkdirSync(path.dirname(dst), { recursive: true });
      const ws = fs.createWriteStream(dst + ".part");
      let got = 0; // se cuentan los bytes que llegan de verdad: el tamaño anunciado (por el navegador o por la nube) no basta
      try {
        await rc(u.id, ["cat", target(r.id, f.src)], { timeout: 3600_000, onStdout: (d) => { got += d.length;
          if (got > MAX_FILE) return new HttpError(413, `«${f.rel[f.rel.length - 1]}» pasa de ${MAX_FILE / 1048576} MB`);
          if (got > room) return new HttpError(507, "No queda espacio en tu cuenta");
          ws.write(d); } });
      } catch (e) { ws.destroy(); fs.rmSync(dst + ".part", { force: true }); throw e; }
      room -= got;
      await new Promise((ok, bad) => ws.end(e => e ? bad(e) : ok()));
      fs.renameSync(dst + ".part", dst); done.push(dst);
      const size = fs.statSync(dst).size, name = f.rel[f.rel.length - 1];
      const node = { id, name, type: typeOf(name), size, ctime: t, mtime: f.mtime };
      const p = dirFor(f.rel); (p ? p.children : roots).push(node);
      copied++; bytes += size;
      if (Date.now() - last > 500) { last = Date.now(); notify(u.id, "nubes", { kind: "import", remote: r.id, copied, total: files.length, bytes }); }
    }
    const ops = []; let parentId = folder?.id;
    if (!parentId) { const n = { id: newId(), name: "De la nube", type: "folder", children: [], ctime: t, mtime: t }; ops.push({ t: "create", parent: st.root.id, node: n }); parentId = n.id; }
    const taken = new Set(((folder?.children) || []).map(c => c.name.toLowerCase()));
    for (const n of roots) { const ext = n.children ? "" : path.extname(n.name), base = n.name.slice(0, n.name.length - ext.length); let nm = n.name; for (let i = 2; taken.has(nm.toLowerCase()); i++) nm = `${base} (${i})${ext}`; taken.add(nm.toLowerCase()); n.name = nm; ops.push({ t: "create", parent: parentId, node: n }); }
    applyOps(u.id, ops, "nubes", { quota: u.quota });
    return { files: copied, bytes, folderId: parentId, ids: roots.map(n => n.id) };
  } catch (e) { for (const d of done) fs.rmSync(d, { force: true }); throw e; }
}

/* ---------- de Sotos a la nube ---------- */
async function exportItems(u, r, ids, destPath, req) {
  const base = cleanPath(destPath); let files = 0, bytes = 0;
  const send = async (n, rel) => {
    guardLocked(u.id, n.id, req);
    if (n.children) { for (const c of n.children) await send(c, rel + "/" + c.name.replace(/[\/\\]/g, "_")); return; }
    const src = blobPath(u.id, n.id); if (!fs.existsSync(src)) return; // sin contenido en el servidor (aún subiéndose)
    await rc(u.id, ["copyto", src, target(r.id, (base ? base + "/" : "") + cleanPath(rel))], { timeout: 3600_000 });
    files++; bytes += fs.statSync(src).size; notify(u.id, "nubes", { kind: "export", remote: r.id, files, bytes });
  };
  for (const id of ids.slice(0, 200)) { const n = userNode(u.id, String(id)); if (!n) continue; await send(n, n.name.replace(/[\/\\]/g, "_")); }
  return { files, bytes };
}

/** borra las conexiones de una cuenta eliminada */
export const purgeClouds = (uid) => { try { fs.rmSync(path.join(CONF_DIR, uid + ".conf"), { force: true }); } catch {} };

export async function handleNubes(req, res, parts) {
  const u = requireUser(req); const [a, b, c] = parts; const url = new URL(req.url, "http://x");
  if (!a && req.method === "GET") {
    const bin = rcloneBin();
    return json(res, 200, { available: !!bin, types: Object.entries(TYPES).map(([id, t]) => ({ id, name: t.name, icon: t.icon, oauth: !!t.oauth, fields: (t.fields || []).map(([k, label, kind, choices]) => ({ k, label, kind: kind || "text", choices })) })),
      remotes: db.prepare("SELECT id, name, type, created FROM cloud_remotes WHERE user_id = ? ORDER BY created").all(u.id) });
  }
  if (!a && req.method === "POST") { rateLimit("nubes-new:" + u.id, 20, 3600_000); return json(res, 201, await createRemote(u, await readJson(req, 16384))); }
  if (a === "auth") {
    if (b === "start" && req.method === "POST") { rateLimit("nubes-auth:" + u.id, 20, 3600_000); const { type } = await readJson(req, 1024); return json(res, 200, jobView(await authStart(u.id, String(type || "")))); }
    const j = jobs.get(String(b || "")); if (!j || j.user !== u.id) fail(404, "Esa autorización ya no existe. Empieza de nuevo.");
    if (!c && req.method === "GET") return json(res, 200, jobView(j));
    if (c === "paste" && req.method === "POST") {
      const { url: pasted } = await readJson(req, 8192); let p;
      try { p = new URL(String(pasted || "").trim()); } catch { fail(400, "Pega la dirección completa de la página que no cargó"); }
      if (!["127.0.0.1", "localhost"].includes(p.hostname) || p.port !== "53682" || !p.searchParams.get("code")) fail(400, "Esa no es la dirección de regreso (debe empezar por http://127.0.0.1:53682/?…code=)");
      const r = await fetch("http://127.0.0.1:53682" + p.pathname + p.search, { redirect: "manual" }).catch(() => null);
      if (!r) fail(410, "La autorización ya se cerró. Empieza de nuevo.");
      for (let i = 0; i < 40 && !j.token && !j.error; i++) await new Promise(ok => setTimeout(ok, 150));
      if (!j.token) fail(400, j.error || "La nube no aceptó el código. Empieza de nuevo.");
      return json(res, 200, jobView(j));
    }
    if (!c && req.method === "DELETE") { killJob(j); jobs.delete(j.id); return json(res, 200, { ok: true }); }
    fail(404, "No encontrado");
  }
  const r = remoteOf(u.id, a);
  if (!b && req.method === "DELETE") { await rc(u.id, ["config", "delete", rname(r.id)]).catch(() => {}); db.prepare("DELETE FROM cloud_remotes WHERE id = ?").run(r.id); return json(res, 200, { ok: true }); }
  if (!b && req.method === "PUT") { const { name } = await readJson(req, 1024); const nm = String(name || "").trim().slice(0, 60); if (!nm) fail(400, "Escribe un nombre"); db.prepare("UPDATE cloud_remotes SET name = ? WHERE id = ?").run(nm, r.id); return json(res, 200, { ok: true }); }
  rateLimit("nubes:" + u.id, 600, 600_000);
  if (b === "ls" && req.method === "GET") {
    const out = await rc(u.id, ["lsjson", target(r.id, url.searchParams.get("path")), "--max-depth", "1"], { timeout: 90_000 });
    const items = JSON.parse(out.out.toString() || "[]").map(x => ({ name: x.Name, dir: !!x.IsDir, size: x.Size > 0 ? x.Size : 0, mtime: Date.parse(x.ModTime) || null, mime: x.MimeType || null }))
      .sort((x, y) => (y.dir - x.dir) || x.name.localeCompare(y.name, "es", { numeric: true }));
    return json(res, 200, { items });
  }
  if (b === "about" && req.method === "GET") { const out = await rc(u.id, ["about", rname(r.id) + ":", "--json"], { timeout: 60_000 }).catch(() => null); return json(res, 200, out ? JSON.parse(out.out.toString() || "{}") : {}); }
  if (b === "file" && req.method === "GET") {
    const p = cleanPath(url.searchParams.get("path")); if (!p) fail(400, "Elige un archivo");
    const name = p.split("/").pop(), ext = (name.split(".").pop() || "").toLowerCase();
    let started = false;
    await rc(u.id, ["cat", target(r.id, p)], { timeout: 3600_000, onStdout: (d) => { if (!started) { started = true; res.writeHead(200, { "content-type": url.searchParams.has("dl") ? "application/octet-stream" : MIME[ext] || "application/octet-stream", "x-content-type-options": "nosniff", "cache-control": "private, no-store", "content-security-policy": "sandbox", "content-disposition": `${url.searchParams.has("dl") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name)}` }); } res.write(d); } })
      .catch(e => { if (!started) throw e; });
    if (!started) res.writeHead(200, { "content-type": "application/octet-stream" });
    return res.end();
  }
  if (b === "import" && req.method === "POST") { const x = await readJson(req, 256 * 1024); if (!Array.isArray(x.items) || !x.items.length) fail(400, "Elige qué traer"); return json(res, 200, await importItems(u, r, x.items, x.dest ? String(x.dest) : null, req)); }
  if (b === "export" && req.method === "POST") { const x = await readJson(req, 64 * 1024); if (!Array.isArray(x.ids) || !x.ids.length) fail(400, "Elige qué enviar"); return json(res, 200, await exportItems(u, r, x.ids, x.path, req)); }
  if (b === "mkdir" && req.method === "POST") { const x = await readJson(req, 8192); const p = cleanPath(x.path); if (!p) fail(400, "Escribe el nombre"); await rc(u.id, ["mkdir", target(r.id, p)]); return json(res, 200, { ok: true }); }
  if (b === "delete" && req.method === "POST") { const x = await readJson(req, 8192); const p = cleanPath(x.path); if (!p) fail(400, "No se puede borrar la raíz"); await rc(u.id, [x.dir ? "purge" : "deletefile", target(r.id, p)], { timeout: 600_000 }); return json(res, 200, { ok: true }); }
  fail(404, "No encontrado");
}
