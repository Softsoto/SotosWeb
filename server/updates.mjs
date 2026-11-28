/* ============================================================
   Sotos — actualizaciones desde el panel de administración
   Una vez al día se mira si hay una versión nueva publicada en GitHub y se avisa a los
   administradores. «Actualizar ahora» hace una copia de seguridad, descarga el paquete,
   comprueba su huella SHA-256, reemplaza la aplicación (nunca los datos ni la configuración)
   y reinicia Sotos.
   No se actualiza solo: una copia de desarrollo (con .git) se actualiza con git, y una
   instalación en Docker cambiando la imagen.
   SOTOS_UPDATE_REPO  repositorio de GitHub de donde salen las versiones (Softsoto/SotosWeb)
   © 2026 Sebastian Sotomontes
   ============================================================ */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { db, DATA_DIR, getSetting, setSetting } from "./db.mjs";
import { addNotification } from "./social.mjs";
import { runBackup } from "./backup.mjs";
import { restart } from "./setup.mjs";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const REPO = process.env.SOTOS_UPDATE_REPO || "Softsoto/SotosWeb";
export const currentVersion = () => { try { return fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim(); } catch { return "0.0.0"; } };
const cmp = (a, b) => { const x = String(a).replace(/^v/, "").split(".").map(Number), y = String(b).replace(/^v/, "").split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
const KEEP = new Set(["data", ".env", "sotos.env"]); // dentro de server/: no se tocan

/* cómo se actualiza esta instalación:
   datos    Docker/NAS con el lanzador: la versión nueva va a SOTOS_DATA/app (sobrevive a recrear el contenedor)
   git      copia de desarrollo: git pull y volver a compilar el escritorio
   carpeta  instalación normal: se reemplaza la aplicación en su carpeta */
const APP_IN_DATA = path.join(DATA_DIR, "app");
function mode() {
  if (process.env.SOTOS_LANZADOR === "1") return "datos";
  if (fs.existsSync(path.join(ROOT, ".git"))) return "git";
  if (fs.existsSync("/.dockerenv")) return "docker-antiguo";
  return "carpeta";
}
const writable = (p) => { try { fs.accessSync(p, fs.constants.W_OK); return true; } catch { return false; } };
function updatable() {
  const m = mode();
  if (m === "docker-antiguo") return { ok: false, mode: m, reason: "Esta imagen de Docker es anterior al botón de actualizar. Reconstrúyela una sola vez (docker compose up -d --build) y desde ahí se actualiza con un clic." };
  if (m === "datos" && !writable(DATA_DIR)) return { ok: false, mode: m, reason: "La carpeta de datos no tiene permiso de escritura." };
  if (m !== "datos" && !writable(path.join(ROOT, "server"))) return { ok: false, mode: m, reason: "La carpeta de Sotos no tiene permiso de escritura." };
  return { ok: true, mode: m };
}

/* Firma de las versiones: cada release trae SHA256SUMS.txt firmado con ed25519 (SHA256SUMS.txt.sig). La clave pública va
   aquí dentro; la privada solo la tiene quien publica. Si falta la firma, no coincide, o la huella del paquete no está en la
   lista firmada, NO se instala nada (aunque alguien entre a la cuenta de GitHub y publique otra cosa). */
const FIRMA_PUB = crypto.createPublicKey(`-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAwtRJMXotwsOmSQhwnC4YlTtWiVUK0IYnCVMIZMXqRXA=
-----END PUBLIC KEY-----`);
/** comprueba la firma de la lista de huellas y devuelve la huella firmada del archivo pedido */
export function verifiedSum(sumsText, sigB64, fileName, pub = FIRMA_PUB, hexLen = 64) {
  let sig; try { sig = Buffer.from(String(sigB64 || "").trim(), "base64"); } catch { sig = null; }
  if (!sig || sig.length !== 64) throw new Error("La versión publicada no trae una firma válida: no se instaló nada");
  if (!crypto.verify(null, Buffer.from(sumsText, "utf8"), pub, sig)) throw new Error("La firma de la versión no es de Sotos: no se instaló nada");
  const line = String(sumsText).split(/\r?\n/).map(l => l.trim().split(/\s+/)).find(([h, n]) => n === fileName && new RegExp(`^[0-9a-f]{${hexLen}}$`).test(h || ""));
  if (!line) throw new Error("El paquete no está en la lista firmada: no se instaló nada");
  return line[0];
}
let cache = null;
export async function checkUpdate(force = false) {
  if (!force && cache && Date.now() - cache.at < 6 * 3600_000) return cache.data;
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { accept: "application/vnd.github+json", "user-agent": "Sotos-updater" }, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}`);
  const rel = await r.json(); const latest = String(rel.tag_name || "").replace(/^v/, "");
  const asset = (rel.assets || []).find(a => /^sotos-[\d.]+\.tar\.gz$/.test(a.name)), sums = (rel.assets || []).find(a => a.name === "SHA256SUMS.txt"), sig = (rel.assets || []).find(a => a.name === "SHA256SUMS.txt.sig");
  const data = { current: currentVersion(), latest, newer: cmp(latest, currentVersion()) > 0, name: rel.name, notes: String(rel.body || "").slice(0, 6000), url: rel.html_url, published: rel.published_at,
    asset: asset ? { name: asset.name, url: asset.browser_download_url, size: asset.size, digest: asset.digest || null } : null, sums: sums?.browser_download_url || null, sig: sig?.browser_download_url || null, signed: !!(sums && sig), ...updatable() };
  cache = { at: Date.now(), data }; return data;
}

const sh = (cmd, args, cwd, env) => new Promise((ok, bad) => execFile(cmd, args, { cwd, env, windowsHide: true, timeout: 600_000 }, (e, o, er) => e ? bad(new Error(String(er || e.message).trim().split("\n").filter(l => /Error|error/.test(l)).pop() || String(er || e.message).trim().split("\n").pop())) : ok(o)));
function copyInto(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); for (const e of fs.readdirSync(src)) copyInto(path.join(src, e), path.join(dst, e)); }
  else fs.copyFileSync(src, dst);
}

// lo que nunca se toca al actualizar: datos, configuración y lanzadores creados por el instalador
const LEAVE = new Set(["data", "node_modules", ".env", "sotos.env", "iniciar-sotos.cmd", "iniciar-sotos.sh", "abrir-sotos.vbs", ".git"]);
const appEntries = (dir) => fs.readdirSync(dir).filter(e => !LEAVE.has(e));
/** reemplaza la aplicación por la del paquete (todo lo que traiga, no una lista fija), guarda la anterior en «backup»,
 *  comprueba que la nueva arranca y, si no, deja todo como estaba */
export async function installPackage(top, backup, log = () => {}) {
  fs.rmSync(backup, { recursive: true, force: true }); fs.mkdirSync(backup, { recursive: true });
  const swap = (from, to, list) => { for (const e of list) { const s = path.join(from, e), d = path.join(to, e); if (!fs.existsSync(s)) continue;
    if (e === "server") { fs.mkdirSync(d, { recursive: true }); for (const f of fs.readdirSync(s)) if (!KEEP.has(f)) { fs.rmSync(path.join(d, f), { recursive: true, force: true }); copyInto(path.join(s, f), path.join(d, f)); } }
    else { fs.rmSync(d, { recursive: true, force: true }); copyInto(s, d); } } };
  const oldList = appEntries(ROOT), newList = appEntries(top);
  swap(ROOT, backup, oldList);                                                        // 1) copia de la versión actual
  for (const e of oldList) if (!newList.includes(e) && e !== "server") fs.rmSync(path.join(ROOT, e), { recursive: true, force: true }); // lo que ya no existe
  swap(top, ROOT, newList);                                                           // 2) la versión nueva
  try { await smoke(ROOT); } // 3) ¿arranca? (con datos temporales)
  catch (e) {
    log("La versión nueva no arrancó: se vuelve a la anterior…");
    for (const e2 of newList) if (!oldList.includes(e2) && e2 !== "server") fs.rmSync(path.join(ROOT, e2), { recursive: true, force: true });
    swap(backup, ROOT, oldList);
    throw new Error("La versión nueva no arrancó y se dejó la anterior (" + String(e.message).slice(0, 200) + ")");
  }
}

/** ejecuta un comando y devuelve la última línea de error si falla (npm en Windows necesita shell) */
const run = (cmd, args, cwd) => new Promise((ok, bad) => {
  const env = { ...process.env }; delete env.NODE_ENV; // el servidor corre en producción; npm y Vite deciden solos
  const p = spawn(cmd, args, { cwd, windowsHide: true, shell: process.platform === "win32", env });
  let err = ""; p.stdout.on("data", () => {}); p.stderr.on("data", d => { err = (err + d).slice(-4000); });
  p.on("error", bad); p.on("close", c => c === 0 ? ok() : bad(new Error(err.trim().split("\n").filter(Boolean).pop() || `${cmd} terminó con código ${c}`)));
});
/** ¿arranca? Se prueba con una carpeta de datos TEMPORAL: la prueba nunca toca ni migra los datos reales */
const smoke = async (root) => { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-smoke-"));
  try { return await sh(process.execPath, [path.join(root, "server", "index.mjs")], root, { ...process.env, SOTOS_SMOKE: "1", SOTOS_DATA: tmp, PX_PORT: "" }); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); } };

/** baja el paquete publicado, comprueba su huella y lo descomprime; devuelve la carpeta con la versión nueva */
async function download(info, dir, log) {
  if (!info.asset) throw new Error("La versión publicada no trae el paquete de Sotos");
  if (!info.sums || !info.sig) throw new Error("La versión publicada no está firmada: no se instaló nada");
  const txt = async (u) => { const x = await fetch(u, { signal: AbortSignal.timeout(30_000) }); if (!x.ok) throw new Error("No se pudo descargar la firma de la versión"); return x.text(); };
  const want = verifiedSum(await txt(info.sums), await txt(info.sig), info.asset.name); // primero la firma: si no es de Sotos, ni se baja el paquete
  const file = path.join(dir, info.asset.name);
  log(`Descargando Sotos ${info.latest} (${(info.asset.size / 1048576).toFixed(1)} MB)…`);
  const r = await fetch(info.asset.url, { signal: AbortSignal.timeout(600_000) }); if (!r.ok) throw new Error("No se pudo descargar el paquete");
  const buf = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(file, buf);
  const sum = crypto.createHash("sha256").update(buf).digest("hex");
  if (sum !== want) throw new Error("La huella del paquete no coincide con la lista firmada: no se instaló nada");
  if (info.asset.digest && info.asset.digest !== "sha256:" + sum) throw new Error("La huella del paquete no coincide: no se instaló nada");
  log("Firma y paquete verificados. Descomprimiendo…");
  const x = path.join(dir, "x"); fs.mkdirSync(x); await sh("tar", ["-xzf", file, "-C", x]);
  const top = fs.readdirSync(x).map(n => path.join(x, n)).find(p => fs.existsSync(path.join(p, "VERSION")));
  if (!top) throw new Error("El paquete no tiene el formato esperado");
  return top;
}

/** Docker/NAS: la versión nueva queda en SOTOS_DATA/app; el lanzador la elige al reiniciar */
async function installInData(top, log) {
  const next = APP_IN_DATA + ".nueva", prev = APP_IN_DATA + ".anterior";
  fs.rmSync(next, { recursive: true, force: true });
  try { fs.renameSync(top, next); } catch { copyInto(top, next); }
  log("Comprobando que la versión nueva arranca…");
  try { await smoke(next); }
  catch (e) { fs.rmSync(next, { recursive: true, force: true }); throw new Error("La versión nueva no arrancó y sigues con la actual (" + String(e.message).slice(0, 200) + ")"); }
  fs.rmSync(prev, { recursive: true, force: true });
  if (fs.existsSync(APP_IN_DATA)) fs.renameSync(APP_IN_DATA, prev);
  fs.renameSync(next, APP_IN_DATA);
}

/* copia con git, en dos fases:
   A) preparar: firma → commit exacto de la etiqueta → worktree temporal en ese commit → npm ci + build + prueba de arranque.
      Hasta aquí la copia activa no cambió nada.
   B) activar: se anota el commit y el escritorio anteriores (manifiesto), se avanza con --ff-only al commit firmado
      y se pone el escritorio ya compilado. Si la prueba final falla, vuelve sola al commit y escritorio anteriores
      (git reset --keep: nunca pisa cambios locales; con cambios locales ni se empieza). */
const git = (args, cwd) => new Promise((ok, bad) => execFile("git", args, { cwd, windowsHide: true, timeout: 600_000 }, (e, o, er) => e ? bad(new Error(String(er || e.message).trim().split("\n").pop())) : ok(String(o).trim())));
const fetchText = async (u) => { const x = await fetch(u, { signal: AbortSignal.timeout(30_000) }); if (!x.ok) throw new Error("No se pudo descargar la firma de la versión"); return x.text(); };
export async function updateGitAt(info, log = () => {}, { root = ROOT, work = path.join(DATA_DIR, "actualizaciones"), pub = FIRMA_PUB, text = fetchText } = {}) {
  if (!info.sums || !info.sig) throw new Error("La versión publicada no está firmada: no se instaló nada");
  const want = verifiedSum(await text(info.sums), await text(info.sig), "git:v" + info.latest, pub, 40); // commit firmado
  if (await git(["status", "--porcelain", "--untracked-files=no"], root)) throw new Error("Esta copia tiene cambios propios sin guardar: guárdalos (commit) antes de actualizar. No se tocó nada.");
  log(`Bajando la versión ${info.latest} de GitHub (git fetch)…`);
  try { await git(["fetch", "--no-tags", "origin", `+refs/tags/v${info.latest}:refs/tags/v${info.latest}`], root); }
  catch (e) { throw new Error("git fetch no pudo traer la versión: " + e.message); }
  const got = await git(["rev-parse", `v${info.latest}^{commit}`], root);
  if (got !== want) throw new Error("La etiqueta de GitHub no es el commit firmado de esta versión: no se instaló nada");
  const prev = await git(["rev-parse", "HEAD"], root);
  try { await git(["merge-base", "--is-ancestor", prev, want], root); } catch { throw new Error("La versión firmada no continúa la rama de esta copia (¿otra rama o cambios propios?). No se tocó nada."); }
  // A) preparar fuera de la copia activa
  fs.mkdirSync(work, { recursive: true });
  const wt = path.join(work, "git-" + info.latest.replace(/[^\w.-]/g, "")); await git(["worktree", "remove", "--force", wt], root).catch(() => {}); fs.rmSync(wt, { recursive: true, force: true });
  await git(["worktree", "add", "--detach", wt, want], root);
  try {
    log("Firma del commit verificada. Preparando la versión nueva aparte (npm ci)…");
    await run("npm", ["ci", "--include=dev"], path.join(wt, "web"));
    log("Compilando el escritorio (tarda uno o dos minutos)…"); await run("npm", ["run", "build"], path.join(wt, "web"));
    log("Comprobando que la versión nueva arranca…"); await smoke(wt);
  } catch (e) { await git(["worktree", "remove", "--force", wt], root).catch(() => {}); throw new Error("La versión nueva no pasó las comprobaciones y sigues con la actual (" + String(e.message).slice(0, 200) + ")"); }
  // B) activar
  // historial: cada activación guarda su manifiesto y el escritorio anterior en su propia carpeta (se conservan las 3 últimas)
  const hist = path.join(work, "historial"), entry = path.join(hist, String(Date.now()).padStart(15, "0")); fs.mkdirSync(entry, { recursive: true });
  const dist = path.join(root, "web", "dist"), distPrev = path.join(entry, "dist");
  if (fs.existsSync(dist)) moveDir(dist, distPrev);
  fs.writeFileSync(path.join(entry, "manifiesto.json"), JSON.stringify({ prev, next: want, version: info.latest, from: currentVersionAt(root), at: Date.now(), distPrev: fs.existsSync(distPrev) }, null, 2));
  try {
    log("Activando la versión nueva…");
    await git(["merge", "--ff-only", want], root);
    moveDir(path.join(wt, "web", "dist"), dist);
    await smoke(root);
  } catch (e) {
    log("Algo falló al activar: volviendo a la versión anterior…");
    await rollbackGitAt({ root, work }).catch(() => {});
    await git(["worktree", "remove", "--force", wt], root).catch(() => {});
    throw new Error("La versión nueva no arrancó y se volvió a la anterior (" + String(e.message).slice(0, 200) + ")");
  }
  await git(["worktree", "remove", "--force", wt], root).catch(() => {});
  for (const old of fs.readdirSync(hist).sort().slice(0, -3)) fs.rmSync(path.join(hist, old), { recursive: true, force: true });
  return want;
}
const currentVersionAt = (root) => { try { return fs.readFileSync(path.join(root, "VERSION"), "utf8").trim(); } catch { return "0.0.0"; } };
function moveDir(from, to) { fs.rmSync(to, { recursive: true, force: true }); try { fs.renameSync(from, to); } catch { copyInto(from, to); fs.rmSync(from, { recursive: true, force: true }); } }
/** vuelve al commit y escritorio anteriores a la última actualización con git (sin tocar datos ni cambios locales) */
const lastEntry = (work) => { const h = path.join(work, "historial"); if (!fs.existsSync(h)) return null; const l = fs.readdirSync(h).filter(n => fs.existsSync(path.join(h, n, "manifiesto.json"))).sort().pop(); return l ? path.join(h, l) : null; };
export async function rollbackGitAt({ root = ROOT, work = path.join(DATA_DIR, "actualizaciones") } = {}) {
  const entry = lastEntry(work); if (!entry) throw new Error("No hay una actualización anterior a la que volver");
  const m = JSON.parse(fs.readFileSync(path.join(entry, "manifiesto.json"), "utf8"));
  if (await git(["rev-parse", "HEAD"], root) !== m.next) throw new Error("Esta copia ya no está en la versión de esa actualización: no se tocó nada");
  await git(["reset", "--keep", m.prev], root); // --keep: si hubiera cambios locales que chocan, se niega en vez de pisarlos
  const dist = path.join(root, "web", "dist"), distPrev = path.join(entry, "dist");
  if (m.distPrev && fs.existsSync(distPrev)) moveDir(distPrev, dist);
  fs.rmSync(entry, { recursive: true, force: true });
  return m;
}
async function updateGit(info, log) { await updateGitAt(info, log); }
export const canRollback = () => mode() === "git" && !!lastEntry(path.join(DATA_DIR, "actualizaciones"));

let running = null;
export function applyUpdate(log) {
  if (running) throw new Error("Ya hay una actualización en curso");
  running = (async () => {
    const info = await checkUpdate(true);
    if (!info.ok) throw new Error(info.reason);
    if (!info.newer) throw new Error("Ya tienes la última versión");
    log("Haciendo una copia de seguridad antes de actualizar…"); await runBackup("antes de actualizar a " + info.latest);
    if (info.mode === "git") await updateGit(info, log);
    else {
      const dir = path.join(DATA_DIR, "actualizaciones"); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      const top = await download(info, dir, log);
      log("Instalando la versión nueva (tus archivos, cuentas y configuración no se tocan)…");
      if (info.mode === "datos") await installInData(top, log);
      else await installPackage(top, path.join(dir, "anterior"), log);
      fs.rmSync(dir, { recursive: true, force: true });
    }
    cache = null;
    setSetting("updatedTo", { version: info.latest, at: Date.now() });
    log(`Sotos ${info.latest} instalado. Reiniciando…`);
    return info.latest;
  })().finally(() => { running = null; });
  return running;
}

// aviso diario a los administradores cuando hay una versión nueva (una vez por versión)
if (process.env.SOTOS_TEST !== "1") {
  const tick = async () => { try { const u = await checkUpdate(true); if (u.newer && getSetting("updateNotified") !== u.latest) { setSetting("updateNotified", u.latest);
    for (const a of db.prepare("SELECT id FROM users WHERE role = 'admin'").all()) addNotification(a.id, { kind: "system", title: `Sotos ${u.latest} está disponible`, body: u.ok ? "Toca aquí y luego «Actualizar»." : u.reason, link: { update: true } }); } } catch {} };
  setTimeout(tick, 5 * 60_000).unref(); setInterval(tick, 24 * 3600_000).unref();
}
export { restart };
