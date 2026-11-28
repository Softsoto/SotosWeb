/* ============================================================
   Sotos — único punto por donde Sotos usa Docker
   · Con ayudante (recomendado): SOTOS_DOCKER_HELPER=http://127.0.0.1:8793 y SOTOS_DOCKER_HELPER_TOKEN=…
     Sotos corre como un usuario SIN acceso a Docker; el ayudante (docker-ayudante.mjs) es el único que lo tiene
     y solo hace lo que permite docker-politica.mjs. Un fallo en Sotos ya no equivale a ser root.
   · Directo (como antes, si no hay ayudante): Sotos llama a docker él mismo, también limitado por la política.
     Para un servidor expuesto se recomienda el ayudante; el panel de administración lo avisa.
   dockerSpawn(args, { cwd }) → objeto con stdout/stderr (eventos «data») y «close» (código), igual que spawn
   © 2026 Sebastian Sotomontes
   ============================================================ */
import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import http from "node:http";
import { checkDockerArgs } from "./docker-politica.mjs";
import { DATA_DIR } from "./db.mjs";

const HELPER = (process.env.SOTOS_DOCKER_HELPER || "").replace(/\/$/, ""), TOKEN = process.env.SOTOS_DOCKER_HELPER_TOKEN || "";
export const dockerMode = () => HELPER ? "ayudante" : "directo";

export function dockerSpawn(args, opts = {}) {
  const ev = new EventEmitter(); ev.stdout = new EventEmitter(); ev.stderr = new EventEmitter();
  const fail = (e) => setImmediate(() => { ev.stderr.emit("data", Buffer.from(String(e.message || e))); ev.emit("close", 1); });
  try { checkDockerArgs(args, { dataDir: DATA_DIR, cwd: opts.cwd }); } catch (e) { fail(e); return ev; }
  if (!HELPER) { // directo
    const p = spawn("docker", args, { cwd: opts.cwd, windowsHide: true });
    p.stdout.on("data", d => ev.stdout.emit("data", d)); p.stderr.on("data", d => ev.stderr.emit("data", d));
    p.on("error", e => fail(e)); p.on("close", c => ev.emit("close", c)); return ev;
  }
  const u = new URL(HELPER + "/docker"), body = JSON.stringify({ args, cwd: opts.cwd || null });
  const req = http.request(u, { method: "POST", headers: { authorization: "Bearer " + TOKEN, "content-type": "application/json", "content-length": Buffer.byteLength(body) } }, res => {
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
