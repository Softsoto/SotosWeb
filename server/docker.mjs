/* ============================================================
   Sotos — único punto por donde Sotos usa Docker
   · Ayudante (recomendado): SOTOS_DOCKER_HELPER=http://127.0.0.1:8793 y SOTOS_DOCKER_HELPER_TOKEN=…
     Sotos corre como un usuario SIN acceso a Docker; el ayudante (docker-ayudante.mjs) es el único que lo tiene y
     solo hace lo que permite docker-politica.mjs. Por HTTP solo en el propio equipo (loopback); a otro equipo,
     solo HTTPS con certificado verificado. Una dirección no válida no recibe nunca el token.
   · Directo: Sotos llama a docker él mismo (con la misma política y validando el Compose efectivo).
     En producción está CERRADO salvo que el administrador lo active a propósito con SOTOS_DOCKER_DIRECT=1
     (p. ej. un NAS que monta docker.sock). El panel lo muestra.
   dockerSpawn(args, { cwd }) → objeto con stdout/stderr (eventos «data») y «close» (código), igual que spawn
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import http from "node:http";
import https from "node:https";
import { checkDockerArgs, makeComposeResolver } from "./docker-politica.mjs";
import { DATA_DIR } from "./db.mjs";

const RAW = (process.env.SOTOS_DOCKER_HELPER || "").trim().replace(/\/$/, ""), TOKEN = process.env.SOTOS_DOCKER_HELPER_TOKEN || "";
/** valida la dirección del ayudante: http solo a loopback, https a cualquier sitio (con certificado verificado) */
export function helperUrl(raw = RAW) {
  if (!raw) return null;
  let u; try { u = new URL(raw); } catch { return { error: "SOTOS_DOCKER_HELPER no es una dirección válida" }; }
  if (u.username || u.password) return { error: "SOTOS_DOCKER_HELPER no puede llevar usuario ni contraseña" };
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (u.protocol === "http:" && !["127.0.0.1", "::1", "localhost"].includes(host)) return { error: "El ayudante de Docker por HTTP solo puede estar en este mismo equipo (127.0.0.1); para otro equipo usa HTTPS" };
  if (!["http:", "https:"].includes(u.protocol)) return { error: "SOTOS_DOCKER_HELPER debe empezar por http:// o https://" };
  return { url: u };
}
const HELPER = helperUrl();
const directAllowed = () => process.env.NODE_ENV !== "production" || process.env.SOTOS_DOCKER_DIRECT === "1";
/** «ayudante» | «directo» | «cerrado» (producción sin ayudante ni permiso explícito) | «mal-configurado» */
export const dockerMode = () => HELPER ? (HELPER.error ? "mal-configurado" : "ayudante") : directAllowed() ? "directo" : "cerrado";
/** detalles para el panel: por qué está cerrado y si Sotos todavía ve docker.sock (no debería, con ayudante) */
export function dockerInfo() {
  let sock = false; for (const s of ["/var/run/docker.sock", "/run/docker.sock"]) { try { fs.accessSync(s, fs.constants.W_OK); sock = true; } catch {} }
  return { mode: dockerMode(), error: HELPER?.error || (dockerMode() === "cerrado" ? "En producción Sotos no usa Docker directamente: configura el ayudante de Docker, o actívalo a propósito con SOTOS_DOCKER_DIRECT=1" : null), sockVisible: sock };
}
let resolver = null; const getResolver = async () => resolver || (resolver = await makeComposeResolver());

export function dockerSpawn(args, opts = {}) {
  const ev = new EventEmitter(); ev.stdout = new EventEmitter(); ev.stderr = new EventEmitter();
  const fail = (e) => setImmediate(() => { ev.stderr.emit("data", Buffer.from(String(e.message || e))); ev.emit("close", 1); });
  const mode = dockerMode();
  if (mode === "mal-configurado" || mode === "cerrado") { fail(new Error(dockerInfo().error)); return ev; }
  if (mode === "directo") {
    (async () => {
      try { checkDockerArgs(args, { dataDir: DATA_DIR, cwd: opts.cwd, resolveCompose: await getResolver() }); } catch (e) { return fail(e); }
      const p = spawn("docker", args, { cwd: opts.cwd, windowsHide: true });
      p.stdout.on("data", d => ev.stdout.emit("data", d)); p.stderr.on("data", d => ev.stderr.emit("data", d));
      p.on("error", e => fail(e)); p.on("close", c => ev.emit("close", c));
    })();
    return ev;
  }
  // ayudante: Sotos solo filtra (no puede resolver el modelo efectivo sin Docker); el ayudante valida todo de nuevo
  try { checkDockerArgs(args, { dataDir: DATA_DIR, cwd: opts.cwd }); } catch (e) { fail(e); return ev; }
  const u = new URL(HELPER.url.href.replace(/\/$/, "") + "/docker"), body = JSON.stringify({ args, cwd: opts.cwd || null });
  const lib = u.protocol === "https:" ? https : http;
  const req = lib.request(u, { method: "POST", headers: { authorization: "Bearer " + TOKEN, "content-type": "application/json", "content-length": Buffer.byteLength(body) }, ...(u.protocol === "https:" ? { rejectUnauthorized: true } : {}) }, res => {
    if (res.statusCode !== 200) { let t = ""; res.on("data", d => t += d); res.on("end", () => fail(new Error(t.slice(0, 300) || "El ayudante de Docker respondió " + res.statusCode))); return; }
    let buf = "", done = false;
    res.on("data", d => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (!l) continue; let m; try { m = JSON.parse(l); } catch { continue; }
      if (m.o != null) ev.stdout.emit("data", Buffer.from(m.o, "base64")); if (m.e != null) ev.stderr.emit("data", Buffer.from(m.e, "base64")); if (m.code != null) { done = true; ev.emit("close", m.code); } } });
    res.on("end", () => { if (!done) ev.emit("close", 1); });
  });
  req.on("error", e => fail(new Error("No se pudo hablar con el ayudante de Docker: " + e.message))); req.end(body);
  return ev;
}
/** como execFile: { ok, out, err } */
export const dockerRun = (args, opts = {}) => new Promise(ok => { const p = dockerSpawn(args, opts); let out = "", err = ""; p.stdout.on("data", d => out += d); p.stderr.on("data", d => err += d); p.on("close", c => ok({ ok: c === 0, out, err, code: c })); });
