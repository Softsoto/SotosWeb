/* ============================================================
   Sotos — WhatsApp integrado: el propio servidor instala, enciende y vigila
   el servicio services/whatsapp (no necesita Docker ni scripts aparte).
   - El código se copia a DATA_DIR/servicios/whatsapp/app: sobrevive a las
     actualizaciones de Sotos, que reemplazan la carpeta del programa.
   - Sus dependencias se instalan con «npm ci» solo cuando cambia el package-lock.
   - Escucha únicamente en 127.0.0.1, en un puerto libre, con el secreto «wa».
   - Si se cae, se reinicia con espera creciente (2 s … 60 s).
   Si WA_URL está definida, se usa ese servicio externo y esto no hace nada.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DATA_DIR, secret, getSetting, setSetting } from "./db.mjs";

const SRC = fileURLToPath(new URL("../services/whatsapp/", import.meta.url));
const HOME = path.join(DATA_DIR, "servicios", "whatsapp"), APP = path.join(HOME, "app");
const FILES = ["index.mjs", "package.json", "package-lock.json"];
const LEGACY_DATA = path.join(SRC, "data"); // donde guardaba las sesiones el script de desarrollo

const st = { state: "off", error: null, port: 0, child: null, stopping: false, retries: 0, timer: null, log: [], busy: null };
const log = (line) => { const l = `${new Date().toISOString().slice(11, 19)} ${String(line).trim()}`; st.log.push(l); if (st.log.length > 80) st.log.shift(); };

export const waExternal = () => (process.env.WA_URL || "").replace(/\/$/, "");
/** dirección del servicio de WhatsApp en uso ("" si no hay) */
export const waUrl = () => waExternal() || (st.port && st.state !== "off" ? `http://127.0.0.1:${st.port}` : "");
export const waInfo = () => ({
  mode: waExternal() ? "externo" : getSetting("wa_integrado", false) ? "integrado" : "apagado",
  state: waExternal() ? "running" : st.state, error: st.error, busy: st.busy, log: st.log.slice(-30),
  available: fs.existsSync(path.join(SRC, "index.mjs")),
});

const hash = (f) => { try { return crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex"); } catch { return ""; } };
const freePort = () => new Promise((ok, bad) => { const s = net.createServer(); s.unref(); s.on("error", bad); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const dataDir = () => { // la sesión ya vinculada con el script de desarrollo se sigue usando (no hay que escanear de nuevo)
  // también si WhatsApp desvinculó la sesión (borra auth/ pero queda el historial chats.db): si no, al volver a vincular se perdería de vista
  try { if (fs.readdirSync(LEGACY_DATA).some(d => fs.existsSync(path.join(LEGACY_DATA, d, "auth", "creds.json")) || fs.existsSync(path.join(LEGACY_DATA, d, "chats.db")))) return LEGACY_DATA; } catch {}
  return path.join(HOME, "datos");
};

/** npm del mismo Node que corre Sotos (o el del PATH) */
function npm(args, cwd) {
  return new Promise((ok, bad) => {
    const cli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
    const [cmd, a] = fs.existsSync(cli) ? [process.execPath, [cli, ...args]] : [process.platform === "win32" ? "npm.cmd" : "npm", args];
    const p = spawn(cmd, a, { cwd, windowsHide: true, shell: process.platform === "win32" && cmd.endsWith(".cmd"), env: { ...process.env, npm_config_fund: "false", npm_config_audit: "false", npm_config_update_notifier: "false" } });
    const out = (d) => String(d).split("\n").filter(Boolean).forEach(log);
    p.stdout.on("data", out); p.stderr.on("data", out);
    p.on("error", (e) => bad(new Error("No se encontró npm en el servidor: " + e.message)));
    p.on("close", (c) => c === 0 ? ok() : bad(new Error(`npm terminó con error (${c}). Revisa el registro.`)));
  });
}

/** copia el código y, si cambió el lockfile, reinstala dependencias */
async function prepare() {
  if (!fs.existsSync(path.join(SRC, "index.mjs"))) throw new Error("Este paquete de Sotos no trae el servicio de WhatsApp");
  fs.mkdirSync(APP, { recursive: true });
  for (const f of FILES) if (fs.existsSync(path.join(SRC, f))) fs.copyFileSync(path.join(SRC, f), path.join(APP, f));
  const lock = hash(path.join(APP, "package-lock.json")), mark = path.join(APP, ".instalado");
  const done = (() => { try { return fs.readFileSync(mark, "utf8").trim(); } catch { return ""; } })();
  if (lock && fs.existsSync(path.join(APP, "node_modules")) && done === lock) return;
  st.busy = "Instalando las dependencias de WhatsApp (una sola vez, 1 o 2 minutos)…"; log(st.busy);
  try { await npm(["ci", "--omit=dev", "--no-audit", "--no-fund"], APP); fs.writeFileSync(mark, lock); log("Dependencias listas"); }
  finally { st.busy = null; }
}

async function launch() {
  if (st.child || st.stopping) return;
  st.state = "starting"; st.error = null;
  try { await prepare(); } catch (e) { st.state = "error"; st.error = e.message; log("ERROR " + e.message); return; }
  if (st.stopping) { st.state = "off"; return; }
  st.port = Number(process.env.WA_PORT) || await freePort();
  const env = { ...process.env, WA_PORT: String(st.port), WA_SECRET: process.env.WA_SECRET || secret("wa"), WA_DATA: dataDir() };
  delete env.WA_URL;
  const child = spawn(process.execPath, ["index.mjs"], { cwd: APP, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  st.child = child; log(`Servicio iniciado en 127.0.0.1:${st.port}`);
  child.stdout.on("data", d => String(d).split("\n").filter(Boolean).forEach(log));
  child.stderr.on("data", d => String(d).split("\n").filter(Boolean).forEach(log));
  const ready = setTimeout(() => { if (st.child === child) { st.state = "running"; st.retries = 0; } }, 1500); // si no se cae al arrancar, está listo
  child.on("exit", (code, sig) => {
    clearTimeout(ready); if (st.child === child) st.child = null;
    if (st.stopping) { st.state = "off"; log("Servicio detenido"); return; }
    st.state = "error"; st.error = `El servicio se cerró (${sig || "código " + code}); se reinicia solo`; log(st.error);
    const wait = Math.min(60_000, 2000 * 2 ** Math.min(st.retries++, 5));
    st.timer = setTimeout(() => { st.timer = null; launch(); }, wait);
  });
}
function stop() {
  st.stopping = true; clearTimeout(st.timer); st.timer = null;
  if (st.child) { try { st.child.kill(); } catch {} } else st.state = "off";
}

/** el administrador lo enciende o lo apaga (queda guardado) */
export async function setWaEnabled(on) {
  if (waExternal()) throw Object.assign(new Error("Este servidor usa un servicio de WhatsApp externo (WA_URL)"), { status: 409 });
  setSetting("wa_integrado", !!on);
  if (on) { st.stopping = false; st.retries = 0; launch(); } else stop();
  return waInfo();
}
/** al arrancar Sotos: si estaba encendido, se vuelve a encender */
export function bootWa() {
  if (waExternal() || !getSetting("wa_integrado", false)) return;
  st.stopping = false; launch();
  const bye = () => { st.stopping = true; try { st.child?.kill(); } catch {} };
  process.once("exit", bye);
}
