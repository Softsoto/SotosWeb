/* ============================================================
   Sotos — Convertidor: video, audio e imágenes con ffmpeg, en el servidor
     GET    /api/convertir                 { ffmpeg, formatos, trabajos } (los trabajos de esta cuenta)
     POST   /api/convertir                 { id, formato } → { job }
     DELETE /api/convertir/<job>           cancela
   El resultado se guarda AL LADO del original con un nombre nuevo (nunca lo reemplaza) y cuenta en la cuota.
   Una conversión a la vez por cuenta y, como mucho, SOTOS_CONVERTIR_MAX a la vez en el servidor (2).
   Solo se ofrecen los formatos cuyo codificador trae el ffmpeg de este equipo.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fail, json, readJson, HttpError } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { userNode, blobPath, loadState, applyOps } from "./fs.mjs";
import { guardLocked } from "./candados.mjs";
import { addNotification } from "./social.mjs";
import { DATA_DIR, rid } from "./db.mjs";

const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg", FFPROBE = process.env.FFPROBE_PATH || "ffprobe";
const MAX_AT_ONCE = Math.max(1, Number(process.env.SOTOS_CONVERTIR_MAX) || 2);
const TMP = path.join(DATA_DIR, "convertir");
fs.mkdirSync(TMP, { recursive: true }); for (const f of fs.readdirSync(TMP)) fs.rmSync(path.join(TMP, f), { force: true }); // restos de un corte

/* formato de salida → de qué tipos se puede convertir, qué codificador necesita y los argumentos */
export const FORMATOS = {
  mp4:  { label: "MP4 (video, el más compatible)", tipo: "video", de: ["video"], enc: "libx264", args: ["-sn", "-dn", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart"] },
  webm: { label: "WebM (video para la web)", tipo: "video", de: ["video"], enc: "libvpx-vp9", args: ["-sn", "-dn", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "33", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4", "-c:a", "libopus", "-b:a", "128k"] },
  mp3:  { label: "MP3 (audio)", tipo: "audio", de: ["audio", "video"], enc: "libmp3lame", args: ["-vn", "-sn", "-dn", "-c:a", "libmp3lame", "-q:a", "2"] },
  m4a:  { label: "M4A / AAC (audio)", tipo: "audio", de: ["audio", "video"], enc: "aac", args: ["-vn", "-sn", "-dn", "-c:a", "aac", "-b:a", "192k"] },
  opus: { label: "Opus (audio liviano)", tipo: "audio", de: ["audio", "video"], enc: "libopus", args: ["-vn", "-sn", "-dn", "-c:a", "libopus", "-b:a", "128k"] },
  flac: { label: "FLAC (audio sin pérdida)", tipo: "audio", de: ["audio", "video"], enc: "flac", args: ["-vn", "-sn", "-dn", "-c:a", "flac"] },
  wav:  { label: "WAV (audio sin comprimir)", tipo: "audio", de: ["audio", "video"], enc: "pcm_s16le", args: ["-vn", "-sn", "-dn", "-c:a", "pcm_s16le"] },
  jpg:  { label: "JPG (foto)", tipo: "img", de: ["img"], enc: "mjpeg", args: ["-frames:v", "1", "-update", "1", "-q:v", "3"] },
  png:  { label: "PNG (imagen sin pérdida)", tipo: "img", de: ["img"], enc: "png", args: ["-frames:v", "1", "-update", "1"] },
  webp: { label: "WebP (imagen liviana)", tipo: "img", de: ["img"], enc: "libwebp", args: ["-frames:v", "1", "-update", "1", "-c:v", "libwebp", "-quality", "85"] },
};
const IMG_IN = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif", "tif", "tiff"]); // svg e ico no

let encoders = null;
/** codificadores que trae el ffmpeg de este equipo (null si no hay ffmpeg) */
function getEncoders() {
  if (encoders !== null) return encoders;
  try {
    const r = spawnSync(FFMPEG, ["-hide_banner", "-encoders"], { windowsHide: true, timeout: 10000, encoding: "utf8" });
    encoders = r.status === 0 ? new Set([...r.stdout.matchAll(/^\s*[VAS][F.][S.][X.][B.][D.]\s+(\S+)/gm)].map(m => m[1])) : false;
  } catch { encoders = false; }
  return encoders;
}
export const formatosDisponibles = (enc = getEncoders()) => enc ? Object.fromEntries(Object.entries(FORMATOS).filter(([, f]) => enc.has(f.enc)).map(([k, f]) => [k, { label: f.label, tipo: f.tipo, de: f.de }])) : {};

/** nombre libre en la carpeta: «Foto.png» → «Foto (2).png» si ya existe */
export function nombreLibre(folder, name) {
  const taken = new Set((folder?.children || []).map(c => c.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf("."), base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : "";
  for (let k = 2; ; k++) { const n = `${base} (${k})${ext}`; if (!taken.has(n.toLowerCase())) return n; }
}
function parentOf(state, id) {
  const go = (n) => { for (const c of n.children || []) { if (c.id === id) return n; const x = go(c); if (x) return x; } return null; };
  return go(state.root);
}
const duracion = (file) => new Promise(ok => {
  const p = spawn(FFPROBE, ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file], { windowsHide: true }); let o = "";
  const t = setTimeout(() => { try { p.kill(); } catch {} ok(null); }, 20000);
  p.stdout.on("data", d => o += d); p.on("error", () => ok(null)); p.on("close", () => { clearTimeout(t); const d = Number(o.trim()); ok(Number.isFinite(d) && d > 0 ? d : null); });
});

const jobs = new Map(); // job → { id, user, src, srcName, formato, state, progress, error, result, proc, started, ended }
const view = (j) => ({ id: j.id, src: j.src, srcName: j.srcName, formato: j.formato, state: j.state, progress: j.progress, error: j.error, result: j.result, started: j.started, ended: j.ended });
setInterval(() => { for (const [k, j] of jobs) if (j.ended && Date.now() - j.ended > 6 * 3600e3) jobs.delete(k); }, 30 * 60e3).unref?.();

async function convertir(u, node, formato) {
  const f = FORMATOS[formato], src = blobPath(u.id, node.id);
  const job = { id: rid(8), user: u.id, src: node.id, srcName: node.name, formato, state: "convirtiendo", progress: 0, error: null, result: null, proc: null, started: Date.now(), ended: null };
  jobs.set(job.id, job);
  const out = path.join(TMP, `${job.id}.${formato}`);
  const finish = (state, extra = {}) => { Object.assign(job, { state, ended: Date.now(), proc: null }, extra); fs.rm(out, { force: true }, () => {}); };
  (async () => {
    const dur = f.tipo === "img" ? null : await duracion(src);
    if (job.state !== "convirtiendo") return; // cancelado mientras se medía
    const p = spawn(FFMPEG, ["-hide_banner", "-loglevel", "error", "-nostats", "-progress", "pipe:1", "-i", src, ...f.args, "-y", out], { windowsHide: true });
    job.proc = p; let err = "";
    const kill = setTimeout(() => { try { p.kill("SIGKILL"); } catch {} }, 3 * 3600e3);
    p.stdout.on("data", d => { const m = /out_time_us=(\d+)/.exec(String(d)); if (m && dur) job.progress = Math.min(99, Math.floor(Number(m[1]) / 1e6 / dur * 100)); });
    p.stderr.on("data", d => { if (err.length < 4000) err += d; });
    p.on("error", e => { clearTimeout(kill); finish("error", { error: "No se pudo ejecutar ffmpeg: " + e.message }); });
    p.on("close", code => {
      clearTimeout(kill);
      if (job.state === "cancelado") return finish("cancelado");
      if (code !== 0 || !fs.existsSync(out) || fs.statSync(out).size === 0) { console.error("[convertidor] ffmpeg:", err.slice(0, 400)); return finish("error", { error: "ffmpeg no pudo convertir este archivo" + (err ? ": " + err.trim().split("\n").pop().slice(0, 160) : "") }); }
      try {
        const { state } = loadState(u.id), folder = parentOf(state, node.id);
        if (!folder) return finish("error", { error: "El original ya no está" });
        const base = node.name.replace(/\.[^.]+$/, "") || "Convertido", name = nombreLibre(folder, `${base}.${formato}`);
        const fid = rid(8), dst = blobPath(u.id, fid); fs.mkdirSync(path.dirname(dst), { recursive: true });
        try { fs.renameSync(out, dst); } catch { fs.copyFileSync(out, dst); }
        const size = fs.statSync(dst).size, t = Date.now();
        try { applyOps(u.id, [{ t: "create", parent: folder.id, node: { id: fid, name, type: f.tipo, size, ctime: t, mtime: t } }], "convertidor", { quota: u.quota }); }
        catch (e) { fs.rmSync(dst, { force: true }); return finish("error", { error: e instanceof HttpError && e.status === 507 ? "No queda espacio en tu cuenta para el archivo convertido" : e.message }); }
        finish("listo", { progress: 100, result: { id: fid, name, size, folder: folder.id } });
        if (Date.now() - job.started > 60e3) addNotification(u.id, { kind: "system", title: "Conversión lista", body: `«${node.name}» → «${name}»`, link: { app: "files" } });
      } catch (e) { finish("error", { error: e.message }); }
    });
  })().catch(e => finish("error", { error: e.message }));
  return job;
}

export async function handleConvertir(req, res, rest) {
  const u = requireUser(req), [jobId] = rest;
  if (req.method === "GET" && !jobId) {
    const enc = getEncoders();
    return json(res, 200, { ffmpeg: !!enc, formatos: formatosDisponibles(enc), trabajos: [...jobs.values()].filter(j => j.user === u.id).sort((a, b) => b.started - a.started).slice(0, 20).map(view) });
  }
  if (req.method === "POST" && !jobId) {
    const enc = getEncoders(); if (!enc) fail(501, "Este servidor no tiene ffmpeg: instálalo para convertir archivos");
    const { id, formato } = await readJson(req);
    if (typeof formato !== "string" || !Object.hasOwn(FORMATOS, formato) || !enc.has(FORMATOS[formato].enc)) fail(400, "Formato no disponible en este servidor");
    const node = userNode(u.id, String(id || "")); if (!node || node.children) fail(404, "Archivo no encontrado");
    guardLocked(u.id, node.id, req);
    const ext = (node.name.split(".").pop() || "").toLowerCase();
    if (!FORMATOS[formato].de.includes(node.type) || (node.type === "img" && !IMG_IN.has(ext))) fail(415, `No se puede convertir «${node.name}» a ${formato.toUpperCase()}`);
    if (!fs.existsSync(blobPath(u.id, node.id))) fail(409, "El archivo todavía se está subiendo al servidor");
    if ([...jobs.values()].some(j => j.user === u.id && j.state === "convirtiendo")) fail(409, "Ya tienes una conversión en curso: espera a que termine");
    if ([...jobs.values()].filter(j => j.state === "convirtiendo").length >= MAX_AT_ONCE) fail(429, "El servidor está ocupado convirtiendo otros archivos; intenta en unos minutos");
    const job = await convertir(u, node, formato);
    return json(res, 200, { job: view(job) });
  }
  if (req.method === "DELETE" && jobId) {
    const j = jobs.get(String(jobId)); if (!j || j.user !== u.id) fail(404, "No existe");
    if (j.state === "convirtiendo") { j.state = "cancelado"; j.ended = Date.now(); try { j.proc?.kill("SIGKILL"); } catch {} }
    return json(res, 200, { job: view(j) });
  }
  fail(404, "No existe");
}
