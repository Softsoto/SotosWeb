/* ============================================================
   Sotos — búsqueda de texto dentro de los archivos (SQLite FTS5, sin dependencias)
   Indexa el contenido de documentos de texto, código, Word/Excel/PowerPoint,
   OpenDocument y PDF del Drive de cada cuenta. El índice se pone al día solo
   unos segundos después de cada cambio y al arrancar el servidor.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import zlib from "node:zlib";
import { db } from "./db.mjs";
import { fail, json } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { loadState, blobPath, onFsChange } from "./fs.mjs";
import { lockedFolder } from "./candados.mjs";

db.exec(`CREATE VIRTUAL TABLE IF NOT EXISTS fs_text USING fts5(user_id UNINDEXED, id UNINDEXED, name, body, tokenize = 'unicode61 remove_diacritics 2');
CREATE TABLE IF NOT EXISTS fs_text_meta (user_id TEXT NOT NULL, id TEXT NOT NULL, sig TEXT NOT NULL, PRIMARY KEY (user_id, id)) WITHOUT ROWID;`);

const MAX_FILE = 40 * 1024 * 1024, MAX_TEXT = 400_000;
const PLAIN = new Set(("txt md markdown csv tsv json xml html htm css scss js mjs cjs jsx ts tsx py java c h cpp hpp cs go rs rb php sh bash ps1 bat sql yml yaml toml ini cfg conf log " +
  "srt vtt tex rtf env gitignore dockerfile kt swift lua r pl vue svelte").split(" "));
const ext = (name) => (String(name).split(".").pop() || "").toLowerCase();
export const indexable = (name) => { const e = ext(name); return PLAIN.has(e) || ["docx", "xlsx", "pptx", "odt", "ods", "odp", "pdf"].includes(e); };

/* ---------- ZIP mínimo (documentos de Office y OpenDocument) ---------- */
export function unzip(buf, want) {
  const out = new Map();
  let eocd = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return out;
  let p = buf.readUInt32LE(eocd + 16); const count = buf.readUInt16LE(eocd + 10);
  for (let k = 0; k < count && p + 46 <= buf.length && buf.readUInt32LE(p) === 0x02014b50; k++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen); p += 46 + nlen + xlen + clen;
    if (!want(name) || off + 30 > buf.length) continue;
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), data = buf.subarray(start, start + csize);
    try { out.set(name, method === 0 ? Buffer.from(data) : method === 8 ? zlib.inflateRawSync(data, { maxOutputLength: 64 * 1024 * 1024 }) : null); } catch {}
  }
  return out;
}
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const xmlText = (s) => s.replace(/<(w:p|a:p|text:p|text:h|row|si|w:br|text:line-break)\b[^>]*\/?>/g, "\n$&").replace(/<w:tab\/>|<text:tab\/>/g, " ")
  .replace(/<[^>]+>/g, "").replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e] ?? m);
function officeText(buf, e) {
  const files = unzip(buf, (n) => e === "docx" ? /^word\/(document|footnotes|endnotes|header\d*|footer\d*)\.xml$/.test(n)
    : e === "pptx" ? /^ppt\/(slides\/slide\d+|notesSlides\/notesSlide\d+)\.xml$/.test(n)
    : e === "xlsx" ? /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(n) : n === "content.xml");
  const order = [...files.keys()].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  let text = "";
  for (const n of order) {
    let x = files.get(n)?.toString("utf8") || "";
    if (e === "xlsx" && n.includes("worksheets")) x = (x.match(/<is>[\s\S]*?<\/is>|<v>[^<]*<\/v>/g) || []).filter(v => !/^<v>\d+<\/v>$/.test(v) || !files.has("xl/sharedStrings.xml")).join(" ");
    text += xmlText(x) + "\n";
  }
  return text;
}

/* ---------- PDF: texto de los operadores Tj/TJ (cubre los PDF con texto normal, no los escaneados) ---------- */
function pdfText(buf) {
  const s = buf.toString("latin1"); let out = "";
  const re = /stream\r?\n/g; let m;
  const chunks = [];
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length, end = s.indexOf("endstream", start); if (end < 0) break;
    const head = s.slice(Math.max(0, m.index - 300), m.index);
    const raw = buf.subarray(start, end);
    let data = null;
    if (/\/FlateDecode/.test(head)) { try { data = zlib.inflateSync(raw); } catch { try { data = zlib.inflateSync(raw.subarray(0, raw.length - 1)); } catch {} } }
    else if (!/\/Filter/.test(head)) data = raw;
    if (data && data.length < 8 * 1024 * 1024) chunks.push(data.toString("latin1"));
    re.lastIndex = end;
    if (chunks.length > 4000) break;
  }
  const str = (t) => t.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (x, c) => ({ n: "\n", r: "", t: " ", b: "", f: "", "(": "(", ")": ")", "\\": "\\" })[c] ?? String.fromCharCode(parseInt(c, 8)));
  const hex = (h) => { h = h.replace(/\s/g, ""); let r = ""; const two = h.length % 4 === 0 && /^(00|FE)/i.test(h); for (let i = 0; i < h.length; i += two ? 4 : 2) r += String.fromCharCode(parseInt(h.substr(i, two ? 4 : 2), 16) || 32); return r; };
  for (const c of chunks) {
    if (!/T[jJ*']/.test(c)) continue;
    for (const b of c.matchAll(/BT([\s\S]*?)ET/g)) {
      let line = "";
      for (const op of b[1].matchAll(/\((?:\\.|[^\\)])*\)|<[0-9a-fA-F\s]+>|\[[^\]]*\]\s*TJ|T\*|Td|TD|'/g)) {
        const v = op[0];
        if (v[0] === "(") line += str(v.slice(1, -1));
        else if (v[0] === "<") line += hex(v.slice(1, -1));
        else if (v[0] === "[") { for (const p of v.matchAll(/\((?:\\.|[^\\)])*\)|<[0-9a-fA-F\s]+>|(-?\d+(?:\.\d+)?)/g)) { if (p[1]) { if (Number(p[1]) < -180) line += " "; } else line += p[0][0] === "(" ? str(p[0].slice(1, -1)) : hex(p[0].slice(1, -1)); } }
        else line += " ";
      }
      out += line + "\n";
      if (out.length > MAX_TEXT) return out;
    }
  }
  return out.replace(/[^\S\n]+/g, " ");
}

/** texto de un archivo (o "" si no se puede leer) */
export function extractText(name, buf) {
  const e = ext(name);
  try {
    if (PLAIN.has(e)) { let t = buf.toString("utf8"); if (e === "html" || e === "htm" || e === "xml") t = xmlText(t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")); return t; }
    if (["docx", "xlsx", "pptx", "odt", "ods", "odp"].includes(e)) return officeText(buf, e);
    if (e === "pdf") return pdfText(buf);
  } catch {}
  return "";
}

/* ---------- mantener el índice al día ---------- */
const pending = new Map(); // userId -> temporizador
function walk(node, path, out) {
  for (const c of node.children || []) {
    if (c.children) walk(c, path ? path + "/" + c.name : c.name, out);
    else out.push({ node: c, path });
  }
  return out;
}
/** pone al día el índice de una cuenta: añade lo nuevo o cambiado y quita lo que ya no está en el Drive */
const busy = new Map(); // userId -> promesa en curso (una sola puesta al día por cuenta)
export function syncUser(userId) {
  if (busy.has(userId)) return busy.get(userId);
  const p = syncNow(userId).finally(() => busy.delete(userId)); busy.set(userId, p); return p;
}
const breathe = () => new Promise(r => setImmediate(r));
async function syncNow(userId) {
  let st; try { st = loadState(userId).state; } catch { return { added: 0, removed: 0 }; }
  const files = walk(st.root, "", []);
  const meta = new Map(db.prepare("SELECT id, sig FROM fs_text_meta WHERE user_id = ?").all(userId).map(r => [r.id, r.sig]));
  const ins = db.prepare("INSERT INTO fs_text(user_id, id, name, body) VALUES(?,?,?,?)");
  const delT = db.prepare("DELETE FROM fs_text WHERE user_id = ? AND id = ?"), delM = db.prepare("DELETE FROM fs_text_meta WHERE user_id = ? AND id = ?");
  const setM = db.prepare("INSERT INTO fs_text_meta(user_id, id, sig) VALUES(?,?,?) ON CONFLICT(user_id, id) DO UPDATE SET sig = excluded.sig");
  const seen = new Set(); let added = 0, removed = 0, slice = Date.now();
  for (const { node } of files) {
    if (Date.now() - slice > 25) { await breathe(); slice = Date.now(); } // no frena al resto del servidor
    seen.add(node.id);
    const sig = `${node.name}|${node.size || 0}|${node.mtime || 0}`;
    if (meta.get(node.id) === sig) continue;
    let body = "";
    if (indexable(node.name) && (node.size || 0) <= MAX_FILE) {
      try { const p = blobPath(userId, node.id); if (fs.existsSync(p) && fs.statSync(p).size <= MAX_FILE) body = extractText(node.name, fs.readFileSync(p)).slice(0, MAX_TEXT); } catch {}
    }
    delT.run(userId, node.id); ins.run(userId, node.id, node.name, body); setM.run(userId, node.id, sig); added++;
  }
  for (const id of meta.keys()) if (!seen.has(id)) { delT.run(userId, id); delM.run(userId, id); removed++; }
  return { added, removed };
}
const schedule = (userId, ms = 2500) => { clearTimeout(pending.get(userId)); pending.set(userId, setTimeout(() => { pending.delete(userId); syncUser(userId).catch(e => console.error("[búsqueda]", e.message)); }, ms).unref?.() ?? null); };
onFsChange((userId) => schedule(userId));
// al arrancar, poco a poco y sin estorbar: una cuenta cada pocos segundos
setTimeout(() => {
  const users = db.prepare("SELECT user_id FROM fs_state").all().map(r => r.user_id); let i = 0;
  const next = () => { if (i >= users.length) return; syncUser(users[i++]).catch(() => {}).finally(() => setTimeout(next, 1500).unref?.()); };
  next();
}, 8000).unref?.();

/** borra el índice de una cuenta eliminada */
export const purgeUser = (userId) => { db.prepare("DELETE FROM fs_text WHERE user_id = ?").run(userId); db.prepare("DELETE FROM fs_text_meta WHERE user_id = ?").run(userId); };

/* ---------- consulta ---------- */
/** convierte lo que escribe la persona en una consulta FTS5 segura: cada palabra como prefijo */
export const toMatch = (q) => String(q || "").normalize("NFC").split(/[^\p{L}\p{N}_]+/u).filter(Boolean).slice(0, 12).map(w => `"${w.replace(/"/g, "")}"*`).join(" ");
export function searchText(userId, q, limit = 30, req = null) {
  const m = toMatch(q); if (!m) return [];
  const st = loadState(userId).state, where = new Map();
  for (const { node, path } of walk(st.root, "", [])) where.set(node.id, { node, path });
  const rows = db.prepare(`SELECT id, snippet(fs_text, 3, '[[', ']]', '…', 14) AS snip, snippet(fs_text, 2, '[[', ']]', '…', 8) AS nsnip, bm25(fs_text, 0, 0, 4, 1) AS score
    FROM fs_text WHERE fs_text MATCH ? AND user_id = ? ORDER BY score LIMIT ?`).all(`{name body}: (${m})`, userId, Math.min(100, limit * 2));
  const out = [];
  for (const r of rows) {
    const w = where.get(r.id); if (!w) continue; // ya no está o está en la papelera
    if (lockedFolder(userId, r.id, req)) continue; // dentro de una carpeta con contraseña que no se ha abierto: ni el nombre ni el texto
    out.push({ id: r.id, name: w.node.name, type: w.node.type, path: w.path, size: w.node.size || 0, mtime: w.node.mtime || 0, snippet: r.snip && r.snip.includes("[[") ? r.snip : "" });
    if (out.length >= limit) break;
  }
  return out;
}

export async function handleSearch(req, res) {
  const u = requireUser(req);
  if (req.method !== "GET") fail(405, "Método no permitido");
  const url = new URL(req.url, "http://x"), q = url.searchParams.get("q") || "";
  if (q.length > 200) fail(400, "Búsqueda demasiado larga");
  if (pending.has(u.id) || busy.has(u.id)) { clearTimeout(pending.get(u.id)); pending.delete(u.id); await syncUser(u.id).catch(() => {}); } // lo recién guardado también aparece
  return json(res, 200, { items: searchText(u.id, q, Math.min(50, Number(url.searchParams.get("limit")) || 30), req) });
}
