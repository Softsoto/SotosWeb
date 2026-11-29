/* ============================================================
   Sotos — Tablón de anuncios (intranet): avisos que el administrador publica para todas las cuentas
   o para algunas, con imagen opcional, enlace, nivel, fechas de inicio y fin, y fijado.
   Formatos:
     banner        franja en la parte de arriba del escritorio
     aviso         ventana que aparece una vez al entrar (hasta que la persona la cierra)
     notificacion  llega a la campana de notificaciones
     (todos quedan además en la app «Anuncios»)
   Imágenes: PNG, JPEG, WebP o GIF de hasta 5 MB, comprobadas por su contenido (nunca SVG ni HTML).
   /api/anuncios                 GET los vigentes para mí (con visto/cerrado)
   /api/anuncios/:id/visto|cerrar POST
   /api/anuncios/:id/imagen      GET la imagen
   /api/anuncios/admin           GET todos (administrador), con cuántos los vieron
   /api/anuncios/admin           POST crear · /admin/:id PUT editar · DELETE borrar · /admin/:id/imagen PUT subir
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { db, DATA_DIR, now, rid } from "./db.mjs";
import { fail, json, readJson, readBody, rateLimit } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { notify } from "./fs.mjs";
import { addNotification } from "./social.mjs";

const DIR = path.join(DATA_DIR, "anuncios");
const KINDS = new Set(["banner", "aviso", "notificacion"]), LEVELS = new Set(["info", "exito", "aviso", "urgente"]);
db.exec(`CREATE TABLE IF NOT EXISTS anuncios (id TEXT PRIMARY KEY, kind TEXT NOT NULL, level TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
  link TEXT, link_label TEXT, image TEXT, audience TEXT NOT NULL DEFAULT '"all"', starts INTEGER, ends INTEGER, dismissible INTEGER NOT NULL DEFAULT 1,
  pinned INTEGER NOT NULL DEFAULT 0, author TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS anuncios_vistos (anuncio_id TEXT NOT NULL, user_id TEXT NOT NULL, seen INTEGER, dismissed INTEGER, PRIMARY KEY (anuncio_id, user_id));`);

const parseAud = (a) => { try { return JSON.parse(a); } catch { return "all"; } };
/** ¿esta cuenta ve este anuncio? */
const forUser = (a, u) => { const aud = parseAud(a.audience); return aud === "all" || (aud === "admins" && u.role === "admin") || (Array.isArray(aud) && aud.includes(u.id)) || u.role === "admin"; };
const live = (a, t = now()) => (!a.starts || a.starts <= t) && (!a.ends || a.ends > t);
const pub = (a, mine) => ({ id: a.id, kind: a.kind, level: a.level, title: a.title, body: a.body, link: a.link, linkLabel: a.link_label, image: a.image ? `/api/anuncios/${a.id}/imagen?v=${a.updated}` : null,
  starts: a.starts, ends: a.ends, dismissible: !!a.dismissible, pinned: !!a.pinned, created: a.created, updated: a.updated, ...(mine ? { seen: !!mine.seen, dismissed: !!mine.dismissed } : {}) });
/** quiénes reciben un anuncio (para avisar en vivo y para la campana) */
function audienceIds(a) {
  const aud = parseAud(a.audience), users = db.prepare("SELECT id, role FROM users WHERE disabled = 0").all();
  return users.filter(u => aud === "all" || (aud === "admins" && u.role === "admin") || (Array.isArray(aud) && aud.includes(u.id))).map(u => u.id);
}
function clean(b, old = {}) {
  const kind = b.kind ?? old.kind, level = b.level ?? old.level ?? "info";
  if (!KINDS.has(kind)) fail(400, "Elige cómo se muestra el anuncio");
  if (!LEVELS.has(level)) fail(400, "Nivel no válido");
  const title = String(b.title ?? old.title ?? "").trim().slice(0, 140); if (!title) fail(400, "Escribe un título");
  const body = String(b.body ?? old.body ?? "").slice(0, 4000);
  let link = b.link !== undefined ? String(b.link || "").trim() : old.link || ""; if (link && !/^https?:\/\/[^\s]{3,1900}$/i.test(link)) fail(400, "El enlace debe empezar por https://");
  const linkLabel = String(b.linkLabel ?? old.link_label ?? "").trim().slice(0, 40);
  let audience = b.audience !== undefined ? b.audience : parseAud(old.audience ?? '"all"');
  if (Array.isArray(audience)) { audience = audience.map(String).filter(x => /^[A-Za-z0-9_-]{1,64}$/.test(x)).slice(0, 2000); if (!audience.length) fail(400, "Elige al menos una cuenta"); }
  else if (!["all", "admins"].includes(audience)) fail(400, "Destinatarios no válidos");
  const date = (v, o) => v === undefined ? o ?? null : v === null || v === "" ? null : (Number.isFinite(+v) ? +v : Date.parse(v)) || fail(400, "Fecha no válida");
  const starts = date(b.starts, old.starts), ends = date(b.ends, old.ends); if (starts && ends && ends <= starts) fail(400, "La fecha de fin debe ser después del inicio");
  return { kind, level, title, body, link: link || null, link_label: linkLabel || null, audience: JSON.stringify(audience), starts, ends,
    dismissible: (b.dismissible ?? (old.dismissible ?? 1) ? 1 : 0) ? 1 : 0, pinned: (b.pinned ?? !!old.pinned) ? 1 : 0 };
}
const IMG = [[/^\x89PNG\r\n\x1a\n/, "png", "image/png"], [/^\xff\xd8\xff/, "jpg", "image/jpeg"], [/^GIF8[79]a/, "gif", "image/gif"], [/^RIFF....WEBP/s, "webp", "image/webp"]];
const imgType = (buf) => { const head = buf.subarray(0, 16).toString("latin1"); return IMG.find(([re]) => re.test(head)) || null; };

/** avisa a quien corresponda (en vivo y, si es «notificación», en la campana) */
function announce(a, fresh) {
  for (const id of audienceIds(a)) {
    try { notify(id, "anuncio", { id: a.id, kind: a.kind }); } catch {}
    if (fresh && a.kind === "notificacion" && live(a)) { try { addNotification(id, { kind: "anuncio", title: a.title, body: a.body.slice(0, 300), link: { app: "anuncios" } }); } catch {} }
  }
}

export async function handleAnuncios(req, res, parts) {
  const u = requireUser(req); const [a, b, c] = parts;
  if (a === "admin") {
    if (u.role !== "admin") fail(403, "Solo para administradores");
    if (!b && req.method === "GET") {
      const total = db.prepare("SELECT COUNT(*) n FROM users WHERE disabled = 0").get().n;
      const rows = db.prepare("SELECT * FROM anuncios ORDER BY pinned DESC, created DESC").all();
      return json(res, 200, { total, items: rows.map(r => ({ ...pub(r), audience: parseAud(r.audience), live: live(r),
        seen: db.prepare("SELECT COUNT(*) n FROM anuncios_vistos WHERE anuncio_id = ? AND seen IS NOT NULL").get(r.id).n,
        reach: audienceIds(r).length })) });
    }
    if (!b && req.method === "POST") {
      rateLimit("anuncios-crear:" + u.id, 60, 3600_000);
      const x = clean(await readJson(req, 32 * 1024)), id = rid(10), t = now();
      db.prepare("INSERT INTO anuncios(id,kind,level,title,body,link,link_label,image,audience,starts,ends,dismissible,pinned,author,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(id, x.kind, x.level, x.title, x.body, x.link, x.link_label, null, x.audience, x.starts, x.ends, x.dismissible, x.pinned, u.id, t, t);
      const row = db.prepare("SELECT * FROM anuncios WHERE id = ?").get(id); announce(row, true);
      return json(res, 201, { item: pub(row) });
    }
    const row = b && db.prepare("SELECT * FROM anuncios WHERE id = ?").get(String(b)); if (b && !row) fail(404, "Ese anuncio no existe");
    if (b && !c && req.method === "PUT") {
      const x = clean(await readJson(req, 32 * 1024), row);
      db.prepare("UPDATE anuncios SET kind=?,level=?,title=?,body=?,link=?,link_label=?,audience=?,starts=?,ends=?,dismissible=?,pinned=?,updated=? WHERE id=?")
        .run(x.kind, x.level, x.title, x.body, x.link, x.link_label, x.audience, x.starts, x.ends, x.dismissible, x.pinned, now(), row.id);
      const nu = db.prepare("SELECT * FROM anuncios WHERE id = ?").get(row.id); announce(nu, false); return json(res, 200, { item: pub(nu) });
    }
    if (b && !c && req.method === "DELETE") {
      const ids = audienceIds(row);
      db.prepare("DELETE FROM anuncios WHERE id = ?").run(row.id); db.prepare("DELETE FROM anuncios_vistos WHERE anuncio_id = ?").run(row.id);
      if (row.image) fs.rmSync(path.join(DIR, row.image), { force: true });
      for (const id of ids) { try { notify(id, "anuncio", { id: row.id, removed: true }); } catch {} }
      return json(res, 200, { ok: true });
    }
    if (b && c === "imagen" && req.method === "PUT") {
      const buf = await readBody(req, 5 * 1024 * 1024 + 1); if (buf.length > 5 * 1024 * 1024) fail(413, "La imagen puede pesar hasta 5 MB");
      if (!buf.length) { if (row.image) fs.rmSync(path.join(DIR, row.image), { force: true }); db.prepare("UPDATE anuncios SET image = NULL, updated = ? WHERE id = ?").run(now(), row.id); }
      else {
        const t = imgType(buf); if (!t) fail(415, "La imagen debe ser PNG, JPEG, WebP o GIF");
        fs.mkdirSync(DIR, { recursive: true }); if (row.image) fs.rmSync(path.join(DIR, row.image), { force: true });
        const name = `${row.id}.${t[1]}`; fs.writeFileSync(path.join(DIR, name), buf);
        db.prepare("UPDATE anuncios SET image = ?, updated = ? WHERE id = ?").run(name, now(), row.id);
      }
      const nu = db.prepare("SELECT * FROM anuncios WHERE id = ?").get(row.id); announce(nu, false); return json(res, 200, { item: pub(nu) });
    }
    fail(404, "No encontrado");
  }
  if (!a && req.method === "GET") {
    const mine = new Map(db.prepare("SELECT * FROM anuncios_vistos WHERE user_id = ?").all(u.id).map(r => [r.anuncio_id, r]));
    const t = now(), rows = db.prepare("SELECT * FROM anuncios ORDER BY pinned DESC, created DESC LIMIT 300").all().filter(r => forUser(r, u) && live(r, t));
    return json(res, 200, { items: rows.map(r => pub(r, mine.get(r.id) || {})) });
  }
  const row = a && db.prepare("SELECT * FROM anuncios WHERE id = ?").get(String(a));
  if (!row || !forUser(row, u)) fail(404, "Ese anuncio no existe");
  if (b === "imagen" && req.method === "GET") {
    if (!row.image) fail(404, "Sin imagen"); const p = path.join(DIR, row.image); if (!fs.existsSync(p)) fail(404, "Sin imagen");
    const type = IMG.find(x => x[1] === row.image.split(".").pop())?.[2] || "application/octet-stream";
    res.writeHead(200, { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=86400", "content-security-policy": "default-src 'none'; sandbox" });
    return fs.createReadStream(p).pipe(res);
  }
  if ((b === "visto" || b === "cerrar") && req.method === "POST") {
    if (b === "cerrar" && !row.dismissible) fail(400, "Este anuncio no se puede cerrar");
    db.prepare(`INSERT INTO anuncios_vistos(anuncio_id,user_id,seen,dismissed) VALUES(?,?,?,?) ON CONFLICT(anuncio_id,user_id) DO UPDATE SET seen = COALESCE(seen, excluded.seen), dismissed = COALESCE(excluded.dismissed, dismissed)`)
      .run(row.id, u.id, now(), b === "cerrar" ? now() : null);
    return json(res, 200, { ok: true });
  }
  fail(404, "No encontrado");
}
