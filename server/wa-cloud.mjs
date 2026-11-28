/* ============================================================
   Sotos — WhatsApp Business (API oficial de Meta, «Cloud API»)
   Un número de empresa por servidor, compartido por las cuentas que el administrador elija
   (una bandeja de atención). No usa ningún cliente no oficial: habla con graph.facebook.com
   con el token del negocio y recibe los mensajes por el webhook firmado de Meta.
     /api/wacloud/webhook        GET verificación (hub.verify_token) · POST mensajes (X-Hub-Signature-256)
     /api/wacloud/config         administrador: ver (sin secretos) / guardar / probar
     /api/wacloud/status|chats|templates|media/:id   cuentas autorizadas
   Reglas de Meta que se respetan: texto libre solo dentro de las 24 h desde el último mensaje del
   cliente; fuera de esa ventana, solo plantillas aprobadas.
   Variables: WA_GRAPH_VERSION (v23.0)
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import crypto from "node:crypto";
import { db, getSetting, setSetting, now } from "./db.mjs";
import { fail, json, readJson, readBody, rateLimit } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { userNode, blobPath, notify } from "./fs.mjs";
import { seal, unseal, isSealed } from "./secretos.mjs";

const GRAPH = "https://graph.facebook.com/" + (/^v\d{1,2}\.\d$/.test(process.env.WA_GRAPH_VERSION || "") ? process.env.WA_GRAPH_VERSION : "v23.0");
const WINDOW = 24 * 3600_000, WAID = /^\d{6,15}$/, MEDIA_ID = /^\d{1,32}$/;
const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", "3gp": "video/3gpp", mp3: "audio/mpeg", ogg: "audio/ogg", opus: "audio/ogg", m4a: "audio/mp4", aac: "audio/aac", amr: "audio/amr",
  pdf: "application/pdf", txt: "text/plain", doc: "application/msword", xls: "application/vnd.ms-excel", ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };
const KIND = (mime) => mime.startsWith("image/") && mime !== "image/webp" ? "image" : mime.startsWith("video/") ? "video" : mime.startsWith("audio/") ? "audio" : "document";
const LIMIT = { image: 5, video: 16, audio: 16, document: 100 }; // MB, límites de Meta

db.exec(`CREATE TABLE IF NOT EXISTS wac_contacts (wa_id TEXT PRIMARY KEY, name TEXT, last_in INTEGER, last_ts INTEGER, unread INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS wac_messages (id TEXT PRIMARY KEY, wa_id TEXT NOT NULL, dir TEXT NOT NULL, type TEXT NOT NULL, body TEXT, media TEXT, ts INTEGER NOT NULL, status TEXT, by_user TEXT);
CREATE INDEX IF NOT EXISTS wac_messages_chat ON wac_messages(wa_id, ts);`);

/* secretos de Meta: en la base de datos solo van cifrados (secretos.mjs), cada uno con su propósito */
const SECRETS = ["token", "appSecret", "verifyToken"], purpose = (f) => `sotos:wacloud:${f}:v1`;
function openAll(raw) { const out = { ...raw }; for (const f of SECRETS) if (raw[f]) out[f] = unseal(purpose(f), raw[f]); return out; }
function store(plain) { // cifra y guarda; comprueba que lo guardado se puede abrir antes de dar por buena la escritura
  if (!plain) { setSetting("wacloud", null); return; }
  const raw = { ...plain }; for (const f of SECRETS) if (plain[f]) raw[f] = seal(purpose(f), plain[f]);
  openAll(raw); setSetting("wacloud", raw);
}
/** migración única e idempotente de la configuración antigua (secretos en claro) dentro de una transacción */
function migrateLegacy() {
  const raw = getSetting("wacloud", null); if (!raw || SECRETS.every(f => !raw[f] || isSealed(raw[f]))) return false;
  db.exec("BEGIN IMMEDIATE");
  try {
    const cur = getSetting("wacloud", null); // otra petición pudo migrarla mientras tanto
    if (cur && SECRETS.some(f => cur[f] && !isSealed(cur[f]))) {
      const plain = { ...cur }; for (const f of SECRETS) if (cur[f] && isSealed(cur[f])) plain[f] = unseal(purpose(f), cur[f]);
      store(plain);
      const check = openAll(getSetting("wacloud", null)); if (SECRETS.some(f => (check[f] || "") !== (plain[f] || ""))) throw new Error("la verificación no coincide");
    }
    db.exec("COMMIT"); return true;
  } catch (e) { try { db.exec("ROLLBACK"); } catch {} console.error("[wacloud] no se pudieron cifrar los secretos (se conservan como estaban):", e.message); return false; }
}
try { migrateLegacy(); } catch {}
/** configuración con los secretos abiertos; si la clave no sirve, sin secretos y con el error (nunca se sobrescribe nada) */
const cfg = () => {
  const raw = getSetting("wacloud", null); if (!raw) return {};
  if (SECRETS.some(f => raw[f] && !isSealed(raw[f]))) migrateLegacy();
  const now2 = getSetting("wacloud", null) || {};
  try { return openAll(now2); }
  catch { const out = { ...now2 }; for (const f of SECRETS) delete out[f]; out.secretsError = "No se pudieron descifrar los secretos de WhatsApp Business (¿cambió SOTOS_SECRETS_KEY o el archivo clave-secretos.key?). No se borró nada: restaura la clave o vuelve a escribir el token y la clave secreta."; return out; }
};
const configured = (c = cfg()) => !!(c.phoneId && c.token && c.appSecret && c.verifyToken);
const allowed = (u, c = cfg()) => configured(c) && (u.role === "admin" || c.users === "all" || (Array.isArray(c.users) && c.users.includes(u.id)));
const audience = (c = cfg()) => db.prepare("SELECT id, role FROM users").all().filter(u => allowed(u, c)).map(u => u.id);
const broadcast = (data) => { for (const id of audience()) { try { notify(id, "wac", data); } catch {} } };
const mask = (s) => s ? "••••" + String(s).slice(-4) : "";

async function graph(pathPart, { method = "GET", body, form, token = cfg().token } = {}) {
  const r = await fetch(`${GRAPH}/${pathPart}`, { method, headers: { authorization: "Bearer " + token, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : form, signal: AbortSignal.timeout(60_000) })
    .catch(() => fail(502, "No se pudo conectar con WhatsApp (Meta)"));
  const j = await r.json().catch(() => ({}));
  if (!r.ok) fail(r.status === 401 || r.status === 403 ? 502 : 400, "WhatsApp respondió: " + String(j.error?.error_user_msg || j.error?.message || r.status).slice(0, 300));
  return j;
}

/* ---------- webhook de Meta ---------- */
function verifySignature(raw, header, appSecret) {
  const m = /^sha256=([0-9a-f]{64})$/.exec(String(header || "")); if (!m) return false;
  const want = crypto.createHmac("sha256", appSecret).update(raw).digest();
  return crypto.timingSafeEqual(want, Buffer.from(m[1], "hex"));
}
function textOf(m) {
  switch (m.type) {
    case "text": return m.text?.body || "";
    case "image": case "video": case "document": case "audio": case "sticker": return m[m.type]?.caption || m[m.type]?.filename || "";
    case "location": return [m.location?.name, m.location?.address, `${m.location?.latitude},${m.location?.longitude}`].filter(Boolean).join(" · ");
    case "button": return m.button?.text || "";
    case "interactive": return m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || "";
    case "reaction": return m.reaction?.emoji || "";
    default: return "";
  }
}
export function ingest(payload) { // separado para poder probarlo sin red
  let n = 0;
  for (const e of payload?.entry || []) for (const ch of e.changes || []) {
    const v = ch.value || {}, names = new Map((v.contacts || []).map(c => [String(c.wa_id), String(c.profile?.name || "").slice(0, 120)]));
    for (const m of v.messages || []) {
      const wa = String(m.from || ""); if (!WAID.test(wa) || !m.id) continue;
      const ts = (Number(m.timestamp) * 1000) || now(), md = m[m.type]?.id ? { id: String(m[m.type].id), mime: String(m[m.type].mime_type || ""), name: String(m[m.type].filename || "").slice(0, 200) } : null;
      const r = db.prepare("INSERT OR IGNORE INTO wac_messages(id, wa_id, dir, type, body, media, ts, status) VALUES(?,?,?,?,?,?,?,?)").run(String(m.id).slice(0, 200), wa, "in", String(m.type || "text").slice(0, 20), textOf(m).slice(0, 65000), md ? JSON.stringify(md) : null, ts, "received");
      if (!r.changes) continue; // Meta reintenta: el mismo mensaje no se guarda dos veces
      db.prepare(`INSERT INTO wac_contacts(wa_id, name, last_in, last_ts, unread) VALUES(?,?,?,?,1)
        ON CONFLICT(wa_id) DO UPDATE SET name = COALESCE(NULLIF(excluded.name,''), name), last_in = MAX(COALESCE(last_in,0), excluded.last_in), last_ts = MAX(COALESCE(last_ts,0), excluded.last_ts), unread = unread + 1`).run(wa, names.get(wa) || "", ts, ts);
      n++; broadcast({ type: "msg", wa_id: wa });
    }
    for (const s of v.statuses || []) {
      if (!s.id || !["sent", "delivered", "read", "failed"].includes(s.status)) continue;
      const order = { sent: 1, delivered: 2, read: 3, failed: 4 }, cur = db.prepare("SELECT status, wa_id FROM wac_messages WHERE id = ?").get(String(s.id));
      if (!cur || (order[cur.status] || 0) >= order[s.status]) continue; // los estados pueden llegar desordenados
      db.prepare("UPDATE wac_messages SET status = ? WHERE id = ?").run(s.status, String(s.id));
      broadcast({ type: "status", wa_id: cur.wa_id, id: s.id, status: s.status });
    }
  }
  return n;
}

/* ---------- envío ---------- */
function saveOut(u, wa, id, type, body, media) {
  const t = now();
  db.prepare("INSERT OR REPLACE INTO wac_messages(id, wa_id, dir, type, body, media, ts, status, by_user) VALUES(?,?,?,?,?,?,?,?,?)").run(id, wa, "out", type, body, media ? JSON.stringify(media) : null, t, "sent", u.id);
  db.prepare("INSERT INTO wac_contacts(wa_id, name, last_ts) VALUES(?, '', ?) ON CONFLICT(wa_id) DO UPDATE SET last_ts = excluded.last_ts").run(wa, t);
  broadcast({ type: "msg", wa_id: wa });
  return { id, ts: t };
}
const inWindow = (wa) => { const c = db.prepare("SELECT last_in FROM wac_contacts WHERE wa_id = ?").get(wa); return !!(c?.last_in && now() - c.last_in < WINDOW); };
const needWindow = (wa) => { if (!inWindow(wa)) fail(409, "Pasaron más de 24 horas desde el último mensaje de este cliente: WhatsApp solo deja enviar una plantilla aprobada"); };

export async function handleWaCloud(req, res, parts) {
  const [a, b, c] = parts;
  if (a === "webhook") {
    const k = cfg();
    if (req.method === "GET") { // Meta comprueba que el webhook es nuestro
      const q = new URL(req.url, "http://x").searchParams;
      if (configured(k) && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === k.verifyToken) { res.writeHead(200, { "content-type": "text/plain" }); return res.end(String(q.get("hub.challenge") || "").slice(0, 200)); }
      return json(res, 403, { error: "No verificado" });
    }
    if (req.method === "POST") {
      const raw = await readBody(req, 2 * 1024 * 1024);
      if (!configured(k) || !verifySignature(raw, req.headers["x-hub-signature-256"], k.appSecret)) return json(res, 401, { error: "Firma no válida" });
      let p; try { p = JSON.parse(raw.toString("utf8")); } catch { return json(res, 400, { error: "JSON no válido" }); }
      ingest(p); return json(res, 200, { ok: true });
    }
    fail(405, "Método no permitido");
  }

  const u = requireUser(req);
  if (a === "config") {
    if (u.role !== "admin") fail(403, "Solo para administradores");
    const k = cfg();
    if (req.method === "GET" && !b) return json(res, 200, { configured: configured(k), phoneId: k.phoneId || "", wabaId: k.wabaId || "", token: mask(k.token), appSecret: mask(k.appSecret), verifyToken: mask(k.verifyToken), hasVerifyToken: !!k.verifyToken, users: k.users || [], number: k.number || "", secretsError: k.secretsError || null });
    if (req.method === "POST" && b === "verify-token") { // mostrarlo es una acción explícita (para pegarlo en Meta)
      rateLimit("wac-reveal:" + u.id, 10, 600_000); if (!k.verifyToken) fail(404, "Aún no hay token de verificación");
      return json(res, 200, { verifyToken: k.verifyToken });
    }
    if (req.method === "PUT" && !b) {
      const x = await readJson(req, 16384), next = { ...k };
      for (const f of ["phoneId", "wabaId"]) if (x[f] !== undefined) { const v = String(x[f] || "").trim(); if (v && !/^\d{5,32}$/.test(v)) fail(400, "Identificador no válido: " + f); next[f] = v; }
      if (x.token) { const v = String(x.token).trim(); if (!/^[A-Za-z0-9_\-.|]{20,1000}$/.test(v)) fail(400, "Token no válido"); next.token = v; }
      if (x.appSecret) { const v = String(x.appSecret).trim(); if (!/^[0-9a-f]{16,128}$/i.test(v)) fail(400, "Clave secreta de la app no válida"); next.appSecret = v; }
      if (x.verifyToken !== undefined) next.verifyToken = String(x.verifyToken || "").trim().slice(0, 200) || crypto.randomBytes(18).toString("hex"); // "" = generar uno nuevo
      if (!next.verifyToken) next.verifyToken = crypto.randomBytes(18).toString("hex");
      if (x.users !== undefined) next.users = x.users === "all" ? "all" : (Array.isArray(x.users) ? x.users.map(String).filter(id => /^[A-Za-z0-9_-]{1,64}$/.test(id)).slice(0, 500) : []);
      if (x.clear) { store(null); return json(res, 200, { ok: true }); }
      delete next.secretsError;
      if (k.secretsError && (!next.token || !next.appSecret)) fail(409, "Los secretos guardados no se pueden descifrar: escribe de nuevo el token y la clave secreta de la app");
      store(next); return json(res, 200, { ok: true, ...(x.verifyToken !== undefined || !k.verifyToken ? { verifyToken: next.verifyToken } : {}) });
    }
    if (req.method === "POST" && b === "test") {
      if (!k.phoneId || !k.token) fail(400, "Falta el identificador del número o el token");
      rateLimit("wac-test:" + u.id, 10, 600_000);
      const j = await graph(`${k.phoneId}?fields=display_phone_number,verified_name,quality_rating`);
      store({ ...k, number: j.display_phone_number || "" });
      return json(res, 200, { number: j.display_phone_number, name: j.verified_name, quality: j.quality_rating });
    }
    fail(405, "Método no permitido");
  }

  const k = cfg();
  if (a === "status") return json(res, 200, { configured: configured(k), allowed: allowed(u, k), number: k.number || "" });
  if (!allowed(u, k)) fail(403, configured(k) ? "El administrador no te dio acceso a WhatsApp Business" : "WhatsApp Business no está configurado en este servidor");

  if (a === "chats" && !b && req.method === "GET") {
    const rows = db.prepare(`SELECT c.wa_id, c.name, c.last_in, c.last_ts, c.unread, (SELECT body FROM wac_messages m WHERE m.wa_id = c.wa_id ORDER BY ts DESC LIMIT 1) AS last, (SELECT dir FROM wac_messages m WHERE m.wa_id = c.wa_id ORDER BY ts DESC LIMIT 1) AS last_dir
      FROM wac_contacts c ORDER BY c.last_ts DESC LIMIT 500`).all();
    return json(res, 200, { chats: rows.map(r => ({ ...r, open: !!(r.last_in && now() - r.last_in < WINDOW) })) });
  }
  if (a === "chats" && b) {
    if (!WAID.test(b)) fail(400, "Número no válido: escríbelo con el código del país, solo cifras");
    if (!c && req.method === "GET") {
      const before = Number(new URL(req.url, "http://x").searchParams.get("before")) || 9e15;
      const msgs = db.prepare("SELECT id, dir, type, body, media, ts, status, by_user FROM wac_messages WHERE wa_id = ? AND ts < ? ORDER BY ts DESC LIMIT 100").all(b, before).reverse().map(m => ({ ...m, media: m.media ? JSON.parse(m.media) : null }));
      const ct = db.prepare("SELECT name, last_in FROM wac_contacts WHERE wa_id = ?").get(b) || {};
      return json(res, 200, { messages: msgs, name: ct.name || "", open: inWindow(b) });
    }
    if (req.method !== "POST") fail(405, "Método no permitido");
    if (c === "read") {
      db.prepare("UPDATE wac_contacts SET unread = 0 WHERE wa_id = ?").run(b);
      const last = db.prepare("SELECT id FROM wac_messages WHERE wa_id = ? AND dir = 'in' ORDER BY ts DESC LIMIT 1").get(b);
      if (last) graph(`${k.phoneId}/messages`, { method: "POST", body: { messaging_product: "whatsapp", status: "read", message_id: last.id } }).catch(() => {}); // doble check azul; si falla no importa
      broadcast({ type: "read", wa_id: b }); return json(res, 200, { ok: true });
    }
    rateLimit("wac-send:" + u.id, 300, 3600_000);
    if (c === "send") {
      const x = await readJson(req, 70000), text = String(x.text || "").trim(); if (!text) fail(400, "Escribe un mensaje"); if (text.length > 4096) fail(400, "WhatsApp admite hasta 4096 caracteres por mensaje");
      needWindow(b);
      const j = await graph(`${k.phoneId}/messages`, { method: "POST", body: { messaging_product: "whatsapp", recipient_type: "individual", to: b, type: "text", text: { preview_url: false, body: text } } });
      return json(res, 200, saveOut(u, b, String(j.messages?.[0]?.id || "local-" + crypto.randomUUID()), "text", text, null));
    }
    if (c === "template") {
      const x = await readJson(req, 16384), name = String(x.name || ""), lang = String(x.lang || "es");
      if (!/^[a-z0-9_]{1,512}$/.test(name) || !/^[a-z]{2,3}(_[A-Z]{2})?$/.test(lang)) fail(400, "Plantilla no válida");
      const params = (Array.isArray(x.params) ? x.params : []).slice(0, 20).map(p => ({ type: "text", text: String(p).slice(0, 1024) }));
      const j = await graph(`${k.phoneId}/messages`, { method: "POST", body: { messaging_product: "whatsapp", to: b, type: "template", template: { name, language: { code: lang }, ...(params.length ? { components: [{ type: "body", parameters: params }] } : {}) } } });
      return json(res, 200, saveOut(u, b, String(j.messages?.[0]?.id || "local-" + crypto.randomUUID()), "template", `[${name}] ${params.map(p => p.text).join(" · ")}`.trim(), null));
    }
    if (c === "file") { // un archivo de Sotos: se sube a Meta y se envía
      const x = await readJson(req, 4096); needWindow(b);
      const n = userNode(u.id, String(x.nodeId || "")); if (!n || n.children) fail(404, "Archivo no encontrado");
      const p = blobPath(u.id, n.id); if (!fs.existsSync(p)) fail(404, "El archivo aún no está en el servidor");
      const ext = (n.name.split(".").pop() || "").toLowerCase(), mime = MIME[ext]; if (!mime) fail(415, "WhatsApp no admite ese tipo de archivo");
      const kind = KIND(mime), size = fs.statSync(p).size; if (size > LIMIT[kind] * 1024 * 1024) fail(413, `WhatsApp admite ${kind === "document" ? "documentos" : "este tipo de archivo"} de hasta ${LIMIT[kind]} MB`);
      const fd = new FormData(); fd.set("messaging_product", "whatsapp"); fd.set("type", mime); fd.set("file", new Blob([fs.readFileSync(p)], { type: mime }), n.name);
      const up = await graph(`${k.phoneId}/media`, { method: "POST", form: fd });
      const caption = String(x.caption || "").slice(0, 1024);
      const media = { id: String(up.id), ...(kind === "document" ? { filename: n.name } : {}), ...(caption && kind !== "audio" ? { caption } : {}) };
      const j = await graph(`${k.phoneId}/messages`, { method: "POST", body: { messaging_product: "whatsapp", to: b, type: kind, [kind]: media } });
      return json(res, 200, saveOut(u, b, String(j.messages?.[0]?.id || "local-" + crypto.randomUUID()), kind, caption || n.name, { id: String(up.id), mime, name: n.name }));
    }
    fail(404, "No encontrado");
  }
  if (a === "templates" && req.method === "GET") {
    if (!k.wabaId) return json(res, 200, { templates: [], note: "Escribe el identificador de la cuenta de WhatsApp Business (WABA) en Administración para ver las plantillas" });
    const j = await graph(`${k.wabaId}/message_templates?fields=name,language,status,category,components&limit=200`);
    return json(res, 200, { templates: (j.data || []).filter(t => t.status === "APPROVED").map(t => ({ name: t.name, lang: t.language, category: t.category, body: (t.components || []).find(x => x.type === "BODY")?.text || "" })) });
  }
  if (a === "media" && b && req.method === "GET") { // adjuntos recibidos: Sotos los pide a Meta con el token (el navegador nunca ve el token)
    if (!MEDIA_ID.test(b)) fail(400, "Adjunto no válido");
    if (!db.prepare("SELECT 1 FROM wac_messages WHERE media LIKE ? LIMIT 1").get(`%"id":"${b}"%`)) fail(404, "Adjunto no encontrado");
    const info = await graph(b), url = new URL(String(info.url || ""));
    if (url.protocol !== "https:" || !/(^|\.)(fbsbx\.com|facebook\.com|whatsapp\.net|fbcdn\.net)$/.test(url.hostname)) fail(502, "Dirección de adjunto inesperada");
    const r = await fetch(url, { headers: { authorization: "Bearer " + k.token }, signal: AbortSignal.timeout(120_000) }); if (!r.ok) fail(502, "No se pudo descargar el adjunto");
    const mime = String(info.mime_type || "application/octet-stream").replace(/[^\w/.+-]/g, "");
    res.writeHead(200, { "content-type": mime, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff", "content-security-policy": "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'" });
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  fail(404, "No encontrado");
}
