/* ============================================================
   Sotos — IA opcional: Ollama en tu propia máquina o cualquier servicio compatible con OpenAI
   (OpenAI, Groq, OpenRouter, LM Studio, vLLM…). Apagada hasta que el administrador la configura.
   Nada sale del servidor si no hay IA configurada; la clave se guarda cifrada (secretos.mjs).
     GET  /api/ia                 ¿hay IA? { enabled, model }
     POST /api/ia/chat            { messages, task? }       -> texto en vivo (text/plain, por trozos)
     POST /api/ia/archivo         { id, task, ask? }        -> resume / responde sobre un archivo del Drive
     GET|PUT /api/ia/config       (administrador)
     POST /api/ia/config/modelos  (administrador) lista de modelos del servicio
     POST /api/ia/config/prueba   (administrador)
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import { getSetting, setSetting } from "./db.mjs";
import { fail, json, readJson, rateLimit } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { seal, unseal, isSealed } from "./secretos.mjs";
import { userNode, blobPath } from "./fs.mjs";
import { guardLocked } from "./candados.mjs";
import { extractText, indexable } from "./busqueda.mjs";

const PURPOSE = "sotos:ia:clave:v1";
const PRESETS = { ollama: "http://127.0.0.1:11434/v1", openai: "https://api.openai.com/v1" };
const DEFAULTS = { enabled: false, provider: "ollama", url: PRESETS.ollama, model: "", key: null, adminsOnly: false, maxChars: 24000 };

export function iaConfig() { return { ...DEFAULTS, ...(getSetting("ia", {}) || {}) }; }
const keyOf = (c) => { try { return c.key && isSealed(c.key) ? unseal(PURPOSE, c.key) : ""; } catch { return ""; } };
const publicCfg = (c) => ({ enabled: c.enabled, provider: c.provider, url: c.url, model: c.model, adminsOnly: c.adminsOnly, maxChars: c.maxChars, hasKey: !!c.key });
const allowed = (u, c) => c.enabled && c.model && (!c.adminsOnly || u.role === "admin");
const cleanUrl = (s) => { const u = new URL(String(s || "").trim()); if (!/^https?:$/.test(u.protocol)) throw new Error("La dirección debe empezar por http:// o https://"); return u.toString().replace(/\/+$/, ""); };

const TASKS = {
  resumir: "Resume el documento en español con un título corto y de 4 a 8 viñetas claras. Termina con una línea «En una frase:» que lo resuma todo. No inventes nada que no esté en el texto.",
  puntos: "Saca del documento, en español, las decisiones, fechas, cifras y tareas pendientes, en viñetas agrupadas por tipo. Si algo no aparece, no lo inventes.",
  preguntar: "Responde en español la pregunta de la persona usando solo el documento. Si la respuesta no está en el documento, dilo.",
  redactar: "Eres un asistente que redacta correos en español, claros y cordiales. Devuelve solo el cuerpo del correo, sin asunto ni explicaciones.",
  explicar: "Explica en español, de forma breve y clara, qué hace el código que te pasan. Señala errores probables y sugiere mejoras concretas.",
  libre: "Eres el asistente de Sotos, la nube personal de la persona. Responde en español, breve y claro.",
};

/** llama al servicio (formato OpenAI) y va pasando el texto a onText; devuelve el texto completo */
export async function complete(messages, { onText = () => {}, signal, cfg = iaConfig() } = {}) {
  const key = keyOf(cfg);
  const r = await fetch(cfg.url.replace(/\/+$/, "") + "/chat/completions", {
    method: "POST", signal,
    headers: { "content-type": "application/json", ...(key ? { authorization: "Bearer " + key } : {}) },
    body: JSON.stringify({ model: cfg.model, messages, stream: true, temperature: 0.3 }),
  }).catch(e => { if (e.name === "AbortError") throw e; throw Object.assign(new Error(cfg.provider === "ollama" ? "No se pudo conectar con Ollama. ¿Está encendido en el servidor?" : "No se pudo conectar con el servicio de IA"), { status: 502 }); });
  if (!r.ok) {
    const t = await r.text().catch(() => ""); let m = ""; try { m = JSON.parse(t).error?.message || JSON.parse(t).error || ""; } catch {}
    throw Object.assign(new Error(r.status === 401 ? "El servicio de IA rechazó la clave" : r.status === 404 ? `El modelo «${cfg.model}» no existe en el servicio` : `El servicio de IA respondió ${r.status}${m ? ": " + String(m).slice(0, 200) : ""}`), { status: 502 });
  }
  let all = "", buf = "";
  const dec = new TextDecoder();
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    let i; while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const d = line.slice(5).trim(); if (d === "[DONE]") return all;
      try { const t = JSON.parse(d).choices?.[0]?.delta?.content; if (t) { all += t; onText(t); } } catch {}
    }
  }
  return all;
}

/** responde por trozos al navegador */
async function stream(req, res, messages, cfg) {
  const ac = new AbortController(); res.on("close", () => { if (!res.writableFinished) ac.abort(); });
  let started = false;
  try {
    await complete(messages, { cfg, signal: ac.signal, onText: (t) => { if (!started) { started = true; res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-accel-buffering": "no" }); } res.write(t); } });
    if (!started) res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
    res.end();
  } catch (e) {
    if (e.name === "AbortError") return;
    if (!started) fail(e.status || 502, e.message);
    res.end("\n\n[Se cortó la respuesta: " + e.message + "]");
  }
}

const clip = (s, n) => s.length > n ? s.slice(0, n) + "\n[…el documento sigue, pero solo se envió el principio]" : s;

export async function handleIa(req, res, parts) {
  const u = requireUser(req);
  const [a, b] = parts; const cfg = iaConfig();

  if (!a && req.method === "GET") return json(res, 200, { enabled: allowed(u, cfg), model: allowed(u, cfg) ? cfg.model : null, provider: allowed(u, cfg) ? cfg.provider : null });

  if (a === "config") {
    if (u.role !== "admin") fail(403, "Solo el administrador configura la IA");
    if (!b && req.method === "GET") return json(res, 200, { ...publicCfg(cfg), presets: PRESETS });
    if (!b && req.method === "PUT") {
      const x = await readJson(req, 16384), next = { ...cfg };
      if ("enabled" in x) next.enabled = !!x.enabled;
      if ("provider" in x) next.provider = x.provider === "openai" ? "openai" : "ollama";
      if ("url" in x) { try { next.url = cleanUrl(x.url); } catch (e) { fail(400, e.message); } }
      if ("model" in x) next.model = String(x.model || "").trim().slice(0, 120);
      if ("adminsOnly" in x) next.adminsOnly = !!x.adminsOnly;
      if ("maxChars" in x) next.maxChars = Math.max(2000, Math.min(400000, Number(x.maxChars) || DEFAULTS.maxChars));
      if (x.key === null) next.key = null; else if (typeof x.key === "string" && x.key.trim()) next.key = seal(PURPOSE, x.key.trim());
      if (next.enabled && !next.model) fail(400, "Elige un modelo antes de encender la IA");
      setSetting("ia", next); return json(res, 200, publicCfg(next));
    }
    if (b === "modelos" && req.method === "POST") {
      const x = await readJson(req, 16384).catch(() => ({})); const probe = { ...cfg };
      if (x.url) { try { probe.url = cleanUrl(x.url); } catch (e) { fail(400, e.message); } }
      if (typeof x.key === "string" && x.key.trim()) probe.key = seal(PURPOSE, x.key.trim());
      const key = keyOf(probe);
      const r = await fetch(probe.url + "/models", { headers: key ? { authorization: "Bearer " + key } : {}, signal: AbortSignal.timeout(10000) }).catch(() => null);
      if (!r) fail(502, "No se pudo conectar con esa dirección");
      if (!r.ok) fail(502, r.status === 401 ? "El servicio rechazó la clave" : `El servicio respondió ${r.status}`);
      const d = await r.json().catch(() => ({}));
      return json(res, 200, { models: (d.data || d.models || []).map(m => m.id || m.name).filter(Boolean).sort() });
    }
    if (b === "prueba" && req.method === "POST") {
      if (!cfg.model) fail(400, "Primero elige un modelo");
      const t0 = Date.now();
      const text = await complete([{ role: "user", content: "Responde solo con la palabra: listo" }], { cfg, signal: AbortSignal.timeout(60000) }).catch(e => fail(e.status || 502, e.name === "TimeoutError" ? "El modelo tardó más de un minuto en responder" : e.message));
      return json(res, 200, { ok: true, text: String(text).trim().slice(0, 200), ms: Date.now() - t0 });
    }
    fail(404, "No encontrado");
  }

  if (!allowed(u, cfg)) fail(403, cfg.enabled ? "La IA está disponible solo para administradores" : "La IA no está configurada en este servidor");
  rateLimit("ia:" + u.id, 120, 3600_000);

  if (a === "chat" && req.method === "POST") {
    const x = await readJson(req, 512 * 1024);
    const msgs = (Array.isArray(x.messages) ? x.messages : []).slice(-30)
      .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .map(m => ({ role: m.role, content: m.content.slice(0, cfg.maxChars) }));
    if (!msgs.length) fail(400, "No hay nada que preguntar");
    return stream(req, res, [{ role: "system", content: TASKS[x.task] || TASKS.libre }, ...msgs], cfg);
  }

  if (a === "archivo" && req.method === "POST") {
    const x = await readJson(req, 64 * 1024);
    const n = userNode(u.id, String(x.id || "")); if (!n || n.children) fail(404, "Archivo no encontrado");
    guardLocked(u.id, n.id, req); // una carpeta con contraseña no se lee sin abrirla
    if (!indexable(n.name)) fail(415, "La IA puede leer documentos de texto, Word, Excel, PowerPoint, OpenDocument y PDF");
    const p = blobPath(u.id, n.id); if (!fs.existsSync(p)) fail(404, "El archivo aún no está en el servidor");
    if (fs.statSync(p).size > 40 * 1024 * 1024) fail(413, "El archivo es demasiado grande para la IA");
    const text = extractText(n.name, fs.readFileSync(p)).trim();
    if (!text) fail(422, n.name.toLowerCase().endsWith(".pdf") ? "Ese PDF no tiene texto que se pueda leer (puede ser una imagen escaneada)" : "El archivo no tiene texto");
    const task = TASKS[x.task] && x.task !== "redactar" && x.task !== "libre" ? x.task : "resumir";
    const ask = task === "preguntar" ? String(x.ask || "").slice(0, 2000) : "";
    if (task === "preguntar" && !ask) fail(400, "Escribe la pregunta");
    return stream(req, res, [{ role: "system", content: TASKS[task] }, { role: "user", content: `Documento «${n.name}»:\n\n${clip(text, cfg.maxChars)}${ask ? "\n\nPregunta: " + ask : ""}` }], cfg);
  }
  fail(404, "No encontrado");
}
