#!/usr/bin/env node
/* ============================================================
   Sotos — prueba de carga
   Levanta un Sotos NUEVO en una carpeta temporal (nunca toca una instalación real),
   crea usuarios de prueba y simula 10 / 50 / 100 / 300 personas usándolo a la vez:
   iniciar sesión, leer su árbol de archivos, crear archivos, subir y bajar contenido.
   Mide tiempos (p50/p95/p99), errores, peticiones por segundo y memoria del servidor.
   Escribe el informe en docs/carga/ (Markdown + JSON).

     node scripts/carga.mjs                 niveles 10,50,100,300 · 20 s cada uno
     node scripts/carga.mjs --niveles 10,50 --segundos 10
     node scripts/carga.mjs --kb 256        tamaño de cada subida (por defecto 64 KB)

   No usa internet. © 2026 Sebastian Sotomontes
   ============================================================ */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const NIVELES = String(arg("niveles", "10,50,100,300")).split(",").map(Number).filter(n => n > 0);
const SEGUNDOS = Number(arg("segundos", 20)), KB = Number(arg("kb", 64));
const PORT = 19000 + Math.floor(Math.random() * 900), B = `http://127.0.0.1:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-carga-"));
const ADMIN = { email: "admin@carga.test", password: "Admin-carga-2026" };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/* ---------- servidor de prueba ---------- */
let proc, errores = "";
async function start() {
  proc = spawn(process.execPath, ["index.mjs"], { cwd: path.join(ROOT, "server"), stdio: ["ignore", "ignore", "pipe"],
    env: { ...process.env, PORT: String(PORT), PX_PORT: "0", HOST: "127.0.0.1", NODE_ENV: "production", SOTOS_DATA: DATA, SOTOS_SUPERVISED: "1", SOTOS_REGISTRATION: "",
      TRUST_PROXY: "1" /* cada usuario simulado llega con su propia IP (x-forwarded-for), como detrás de un proxy */ } });
  proc.stderr.on("data", d => { errores += d; });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(B + "/api/health")).ok) return; } catch {} await sleep(150); }
  throw new Error("el servidor de prueba no arrancó:\n" + errores.slice(-1500));
}
const stop = () => new Promise(r => { if (!proc || proc.exitCode !== null) return r(); proc.once("exit", r); proc.kill(); });

/** memoria residente del proceso del servidor (MB) */
function rssMb(pid) {
  try {
    if (process.platform === "linux") return Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, "utf8"))[1]) / 1024;
    if (process.platform === "win32") { const o = execFileSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { encoding: "utf8", windowsHide: true }); return Number(o.split('","')[4].replace(/[^\d]/g, "")) / 1024; }
    return Number(execFileSync("ps", ["-o", "rss=", "-p", String(pid)], { encoding: "utf8" }).trim()) / 1024;
  } catch { return NaN; }
}

/* ---------- cliente con cookie ---------- */
function cliente(ip) {
  let cookie = "";
  const call = async (method, p, body, extra = {}) => {
    const isBuf = Buffer.isBuffer(body);
    const r = await fetch(B + "/api/" + p, { method, headers: { "x-sotos": "1", "x-forwarded-for": ip, cookie, ...(body && !isBuf ? { "content-type": "application/json" } : {}), ...extra }, body: body ? (isBuf ? body : JSON.stringify(body)) : undefined });
    const sc = r.headers.getSetCookie?.() || []; if (sc.length) cookie = sc.map(x => x.split(";")[0]).join("; ");
    const buf = Buffer.from(await r.arrayBuffer());
    return { s: r.status, buf, json: () => { try { return JSON.parse(buf.toString()); } catch { return null; } } };
  };
  return { call };
}

/* ---------- instalación ---------- */
async function instalar() {
  await start();
  await fetch(B + "/api/install/status");
  const cf = path.join(DATA, "codigo-instalacion.txt"); for (let i = 0; i < 50 && !fs.existsSync(cf); i++) await sleep(100);
  const code = fs.readFileSync(cf, "utf8").match(/\d{3}-\d{3}/)[0];
  const r = await fetch(B + "/api/install/install", { method: "POST", headers: { "x-sotos": "1", "x-setup-code": code, "content-type": "application/json" },
    body: JSON.stringify({ adminName: "Admin carga", adminEmail: ADMIN.email, adminPassword: ADMIN.password, siteName: "Sotos carga", registration: "closed" }) });
  const t = await r.text(); if (r.status !== 200 || /"error"/.test(t)) throw new Error("instalación: " + t.slice(-400));
  await new Promise(ok => { if (proc.exitCode !== null) return ok(); proc.once("exit", ok); setTimeout(ok, 5000); }); await stop(); await start();
}

/* ---------- estadística ---------- */
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
const r1 = (n) => Math.round(n * 10) / 10;
class Medidor {
  constructor() { this.ops = {}; }
  async medir(nombre, fn, esperado = 200) {
    const o = this.ops[nombre] ||= { t: [], err: 0, codes: {} };
    const t0 = performance.now(); let s;
    try { const r = await fn(); s = r.s; if (r.verify && !r.verify()) s = "datos distintos"; } catch (e) { s = e.cause?.code || e.message; }
    o.t.push(performance.now() - t0);
    if (s !== esperado && !(Array.isArray(esperado) && esperado.includes(s))) { o.err++; o.codes[s] = (o.codes[s] || 0) + 1; }
  }
  resumen() { return Object.fromEntries(Object.entries(this.ops).map(([k, o]) => [k, { n: o.t.length, errores: o.err, codigos: o.codes, p50: r1(pct(o.t, 50)), p95: r1(pct(o.t, 95)), p99: r1(pct(o.t, 99)), max: r1(Math.max(0, ...o.t)) }])); }
}

/* ---------- un usuario simulado ---------- */
async function usuario(i, m, hasta, payload) {
  const c = cliente(`10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`);
  const email = `u${i}@carga.test`, password = `Usuario-${i}-carga`;
  await m.medir("iniciar sesión", () => c.call("POST", "auth/login", { email, password }));
  await m.medir("leer árbol (fs/state)", () => c.call("GET", "fs/state"));
  let n = 0;
  while (performance.now() < hasta) {
    const id = `c${i}x${n++}${crypto.randomBytes(3).toString("hex")}`;
    await m.medir("crear archivo (fs/ops)", () => c.call("POST", "fs/ops", { origin: "carga", ops: [{ t: "create", parent: "root", node: { id, name: `prueba-${n}.bin`, type: "file", size: payload.length, mtime: Date.now() } }] }));
    await m.medir("subir contenido", () => c.call("PUT", "fs/blob/" + id, payload, { "content-type": "application/octet-stream" }));
    await m.medir("bajar contenido", async () => { const r = await c.call("GET", "fs/blob/" + id); return { s: r.s, verify: () => r.buf.equals(payload) }; });
    await m.medir("leer árbol (fs/state)", () => c.call("GET", "fs/state"));
    if (n % 3 === 0) await m.medir("papelera (fs/ops)", () => c.call("POST", "fs/ops", { origin: "carga", ops: [{ t: "trash", ids: [id], at: Date.now() }] }));
    await sleep(200 + Math.random() * 300); // una persona no hace clic sin parar
  }
}

async function nivel(N, payload) {
  const m = new Medidor(), mem = []; const t0 = performance.now(), hasta = t0 + SEGUNDOS * 1000;
  const tick = setInterval(() => mem.push(rssMb(proc.pid)), 500);
  await Promise.all(Array.from({ length: N }, (_, i) => sleep(Math.random() * 1000).then(() => usuario(i, m, hasta, payload))));
  clearInterval(tick); mem.push(rssMb(proc.pid));
  const dur = (performance.now() - t0) / 1000, res = m.resumen();
  const total = Object.values(res).reduce((s, o) => s + o.n, 0), errs = Object.values(res).reduce((s, o) => s + o.errores, 0);
  const memOk = mem.filter(Number.isFinite);
  return { usuarios: N, segundos: r1(dur), peticiones: total, porSegundo: r1(total / dur), errores: errs, tasaError: r1(100 * errs / Math.max(1, total)),
    memoriaMb: { max: r1(Math.max(0, ...memOk)), fin: r1(memOk.at(-1) || 0) }, operaciones: res };
}

/* ---------- principal ---------- */
const pausa = () => sleep(1500);
(async () => {
  const MAX = Math.max(...NIVELES), payload = crypto.randomBytes(KB * 1024);
  console.log(`[carga] Sotos de prueba en ${B} · datos en ${DATA}`);
  await instalar();
  const admin = cliente("10.255.255.1");
  if ((await admin.call("POST", "auth/login", ADMIN)).s !== 200) throw new Error("no entra el administrador");
  console.log(`[carga] creando ${MAX} usuarios de prueba…`);
  for (let i = 0; i < MAX; i += 10) await Promise.all(Array.from({ length: Math.min(10, MAX - i) }, (_, k) => admin.call("POST", "admin/users", { email: `u${i + k}@carga.test`, name: `Usuario ${i + k}`, password: `Usuario-${i + k}-carga`, quotaMb: 512 })
    .then(r => { if (r.s !== 201) throw new Error(`crear usuario ${i + k}: ${r.s} ${r.buf.toString().slice(0, 200)}`); })));
  const reposo = rssMb(proc.pid), resultados = [];
  for (const N of NIVELES) {
    console.log(`[carga] ${N} usuarios durante ${SEGUNDOS} s…`);
    const r = await nivel(N, payload); resultados.push(r);
    console.log(`         ${r.peticiones} peticiones · ${r.porSegundo}/s · errores ${r.errores} (${r.tasaError} %) · memoria máx ${r.memoriaMb.max} MB`);
    await pausa();
  }
  const info = { fecha: new Date().toISOString(), equipo: { so: `${os.type()} ${os.release()}`, cpu: os.cpus()[0]?.model, nucleos: os.cpus().length, memoriaGb: r1(os.totalmem() / 2 ** 30), node: process.version },
    parametros: { niveles: NIVELES, segundos: SEGUNDOS, kbPorArchivo: KB }, memoriaReposoMb: r1(reposo), resultados, erroresServidor: errores.trim().slice(-3000) };
  const dir = path.join(ROOT, "docs", "carga"); fs.mkdirSync(dir, { recursive: true });
  const stamp = info.fecha.slice(0, 10);
  fs.writeFileSync(path.join(dir, `carga-${stamp}.json`), JSON.stringify(info, null, 2));
  fs.writeFileSync(path.join(dir, `carga-${stamp}.md`), informe(info));
  console.log(`[carga] informe en docs/carga/carga-${stamp}.md`);
  await stop(); fs.rmSync(DATA, { recursive: true, force: true });
})().catch(async e => { console.error("[carga] FALLÓ:", e.message); await stop(); try { fs.rmSync(DATA, { recursive: true, force: true }); } catch {} process.exit(1); });

function informe(i) {
  const L = [`# Prueba de carga de Sotos (${i.fecha.slice(0, 10)})`, "",
    `Equipo: ${i.equipo.so}, ${i.equipo.cpu} (${i.equipo.nucleos} núcleos), ${i.equipo.memoriaGb} GB, Node ${i.equipo.node}. El servidor y los clientes simulados corrían en el mismo equipo, así que los números son un piso, no un techo.`, "",
    `Cada usuario simulado inicia sesión con su propia IP, lee su árbol de archivos y repite: crear un archivo, subir ${i.parametros.kbPorArchivo} KB, bajarlo y comprobar que llegó idéntico, releer el árbol y, una de cada tres veces, mandarlo a la papelera; con una pausa de 0,2 a 0,5 s entre vueltas. Cada nivel dura ${i.parametros.segundos} s.`, "",
    `Memoria del servidor en reposo: ${i.memoriaReposoMb} MB.`, "",
    "| Usuarios | Peticiones | Por segundo | Errores | Memoria máx. | p95 global aprox. |", "|---:|---:|---:|---:|---:|---:|"];
  for (const r of i.resultados) { const p95 = Math.max(...Object.values(r.operaciones).map(o => o.p95)); L.push(`| ${r.usuarios} | ${r.peticiones} | ${r.porSegundo} | ${r.errores} (${r.tasaError} %) | ${r.memoriaMb.max} MB | ${p95} ms (peor operación) |`); }
  for (const r of i.resultados) {
    L.push("", `## ${r.usuarios} usuarios`, "", "| Operación | Veces | p50 | p95 | p99 | Máx. | Errores |", "|---|---:|---:|---:|---:|---:|---|");
    for (const [k, o] of Object.entries(r.operaciones)) L.push(`| ${k} | ${o.n} | ${o.p50} ms | ${o.p95} ms | ${o.p99} ms | ${o.max} ms | ${o.errores ? `${o.errores}: ${Object.entries(o.codigos).map(([c, n]) => `${c}×${n}`).join(", ")}` : "0"} |`);
  }
  if (i.erroresServidor) L.push("", "## Salida de errores del servidor", "", "```", i.erroresServidor, "```");
  L.push("", "© 2026 Sebastian Sotomontes");
  return L.join("\n") + "\n";
}
