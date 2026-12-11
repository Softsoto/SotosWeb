#!/usr/bin/env node
/* ============================================================
   Sotos Storage Engine — servicio
   Proceso aparte, el ÚNICO de Sotos con permisos sobre discos, montajes, Samba y usuarios del NAS.
   Escucha en un socket Unix (por defecto /run/sotos-storage/motor.sock, permisos 0660, grupo de Sotos):
   el servidor web de Sotos corre como otro usuario sin privilegios y solo puede pedir operaciones de la
   lista (politica.mjs). Nada de órdenes libres.

     POST /op  { op, args, confirmacion?, texto? }   cabecera x-sotos-quien: quién lo pide (para el registro)
     → { ok: true, data } | { ok: false, error } | 428 { ok: false, confirmar: { token, resumen, escribir } }

   Operaciones destructivas: la primera llamada devuelve un token de un solo uso (2 minutos) y lo que hay que
   escribir para confirmar (el disco o el nombre). La segunda llamada repite la operación con ese token y el
   texto exacto. Los cambios se hacen de a uno (cola); las consultas no esperan.
   Además: programa instantáneas y copias, y vigila discos (SMART, temperatura), RAID, pools y espacio.

   Variables: SOTOS_STORAGE_SOCKET, SOTOS_STORAGE_GID (grupo dueño del socket), SOTOS_STORAGE_LOG,
   SOTOS_STORAGE_PORT + SOTOS_STORAGE_TOKEN (solo para desarrollo: TCP en 127.0.0.1 con token),
   SOTOS_STORAGE_MOCK (carpeta de muestras: no ejecuta nada real).
   Sin dependencias. © 2026 Sebastian Sotomontes
   ============================================================ */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { OPS, cargarEstado, guardarEstado, inventario, volumenes, lanzarCopia } from "./politica.mjs";
import { crearAuditoria } from "./auditoria.mjs";
import { ejecutar, correr, modoPrueba } from "./ejecutor.mjs";
import { parseSmart, parseMdstat, parseBtrfsShow, parseSubvolumes } from "./lectores.mjs";
import { Rechazo } from "./dispositivos.mjs";

const CADA = { hora: 3600e3, dia: 864e5, semana: 7 * 864e5 };

export function crearMotor({ logFile = path.join(process.env.SOTOS_STORAGE_LOG || "/var/log/sotos-storage", "auditoria.jsonl") } = {}) {
  const audit = crearAuditoria(logFile);
  const st = cargarEstado();
  const trabajos = new Map();
  const tokens = new Map();
  const guardar = () => guardarEstado(st);
  const ctx = { st, audit, trabajos, guardar };
  let cola = Promise.resolve();
  const enCola = (fn) => { const p = cola.then(fn, fn); cola = p.catch(() => {}); return p; };
  const huella = (op, args) => crypto.createHash("sha256").update(op + "\0" + JSON.stringify(args ?? {})).digest("hex");

  /** atiende una petición ya leída: { op, args, confirmacion, texto }, quien */
  async function atender(body, quien = "?") {
    const { op, args = {}, confirmacion, texto } = body || {};
    const def = Object.hasOwn(OPS, op) ? OPS[op] : null;
    if (!def) return { status: 404, body: { ok: false, error: "Operación desconocida" } };
    if (typeof args !== "object" || Array.isArray(args) || args === null) return { status: 400, body: { ok: false, error: "Datos no válidos" } };
    if (def.lee) {
      try { return { status: 200, body: { ok: true, data: await def.run(args, ctx) } }; }
      catch (e) { return { status: e.status || 500, body: { ok: false, error: e.message } }; }
    }
    if (def.destructiva) {
      const h = huella(op, args);
      if (!confirmacion) {
        for (const [k, t] of tokens) if (t.exp < Date.now()) tokens.delete(k);
        const token = crypto.randomBytes(24).toString("hex");
        const escribir = String(def.confirmar(args) ?? "");
        tokens.set(token, { op, h, quien, escribir, exp: Date.now() + 120e3 });
        return { status: 428, body: { ok: false, confirmar: { token, resumen: def.resumen(args), escribir } } };
      }
      const t = tokens.get(String(confirmacion)); tokens.delete(String(confirmacion));
      if (!t || t.exp < Date.now() || t.op !== op || t.h !== h || t.quien !== quien) return { status: 409, body: { ok: false, error: "La confirmación venció o no corresponde; empieza de nuevo" } };
      if (String(texto ?? "") !== t.escribir) return { status: 409, body: { ok: false, error: `Para confirmar hay que escribir exactamente «${t.escribir}»` } };
    }
    return enCola(async () => {
      try {
        const data = await def.run(args, ctx); guardar();
        audit.anotar({ quien, op, args, ok: true }); return { status: 200, body: { ok: true, data } };
      } catch (e) {
        audit.anotar({ quien, op, args, ok: false, detalle: e.message });
        return { status: e instanceof Rechazo ? e.status : (e.status || 500), body: { ok: false, error: e.message } };
      }
    });
  }

  /* ---------------- vigía: alertas ---------------- */
  function alerta(vivas, key, level, title, detail) {
    vivas.add(key); const a = st.alerts[key];
    if (a) { a.last = Date.now(); a.level = level; a.title = title; a.detail = detail; }
    else st.alerts[key] = { key, level, title, detail, first: Date.now(), last: Date.now() };
  }
  async function vigilar() {
    const vivas = new Set();
    try {
      const inv = await inventario();
      for (const d of inv.devs.filter(x => x.type === "disk" && !x.removable && !/^(loop|zram|sr)/.test(x.name))) {
        const r = await ejecutar("smartctl", ["-j", "-a", d.path]); if (!r.out.trim()) continue;
        let s; try { s = parseSmart(r.out); } catch { continue; }
        const id = s.serial || d.path, nombre = `${d.path} (${s.model || d.model || "disco"})`;
        if (s.health === "falla") alerta(vivas, "smart:" + id, "critico", `El disco ${nombre} está fallando`, s.problems.join(" · ") + ". Cámbialo cuanto antes y revisa tus copias.");
        else if (s.health === "atencion") alerta(vivas, "smart:" + id, "aviso", `El disco ${nombre} muestra desgaste`, s.problems.join(" · "));
        if (s.temperature >= 60) alerta(vivas, "temp:" + id, "critico", `${nombre} está muy caliente (${s.temperature} °C)`, "Revisa la ventilación del equipo.");
        else if (s.temperature >= 52) alerta(vivas, "temp:" + id, "aviso", `${nombre} está caliente (${s.temperature} °C)`, "Lo ideal es por debajo de 45 °C.");
      }
    } catch {}
    try {
      for (const a of parseMdstat(fs.readFileSync(path.join(process.env.SOTOS_STORAGE_PROC || "/proc", "mdstat"), "utf8"))) {
        if (a.state === "degradado") alerta(vivas, "raid:" + a.name, "critico", `El RAID ${a.name} está degradado`, `Funcionan ${a.working} de ${a.total} discos. Si falla otro, se pierden los datos. Reemplaza el disco dañado.`);
        if (a.state === "reconstruyendo") alerta(vivas, "raid:" + a.name, "aviso", `El RAID ${a.name} se está reconstruyendo (${a.sync.percent} %)`, `Faltan unos ${Math.round(a.sync.minutesLeft)} minutos. No apagues el equipo.`);
      }
    } catch {}
    try {
      for (const p of parseBtrfsShow((await ejecutar("btrfs", ["filesystem", "show", "--raw"])).out)) if (p.degraded) alerta(vivas, "pool:" + p.uuid, "critico", `Al pool ${p.label || p.uuid} le falta un disco`, "Conecta o reemplaza el disco que falta.");
    } catch {}
    try {
      for (const v of await volumenes()) {
        const pct = v.size ? Math.round(v.used / v.size * 100) : 0;
        if (pct >= 95) alerta(vivas, "espacio:" + v.name, "critico", `El volumen ${v.name} está lleno (${pct} %)`, "Libera espacio o añade un disco.");
        else if (pct >= 85) alerta(vivas, "espacio:" + v.name, "aviso", `El volumen ${v.name} va en ${pct} %`, "Pronto se quedará sin espacio.");
      }
    } catch {}
    for (const h of st.history.filter(h => !h.ok && h.ended > Date.now() - 864e5)) vivas.add("copia:" + h.target), alerta(vivas, "copia:" + h.target, "aviso", `Falló la copia hacia ${h.target}`, h.error || "Revisa el destino.");
    for (const k of Object.keys(st.alerts)) if (!vivas.has(k)) delete st.alerts[k]; // lo que se arregló deja de avisar
    guardar();
  }

  /* ---------------- programas: instantáneas y copias ---------------- */
  async function programas() {
    for (const s of st.schedules) {
      if (Date.now() - (s.last || 0) < CADA[s.every]) continue;
      s.last = Date.now();
      try {
        if (s.kind === "instantanea") {
          await enCola(() => OPS["instantanea.crear"].run({ volumen: s.volume }, ctx));
          const v = (await volumenes()).find(x => x.name === s.volume);
          const snaps = parseSubvolumes((await ejecutar("btrfs", ["subvolume", "list", "-o", "--sort=gen", path.join(v.target, ".instantaneas")])).out).map(x => path.basename(x.path)).filter(n => /^\d{4}-/.test(n)).sort();
          for (const old of snaps.slice(0, Math.max(0, snaps.length - s.keep))) await enCola(() => correr("btrfs", ["subvolume", "delete", path.join(v.target, ".instantaneas", old)]));
          audit.anotar({ quien: "programa", op: "instantanea.crear", args: { volumen: s.volume }, ok: true });
        } else if (s.kind === "copia") {
          await lanzarCopia(ctx, { origen: s.volume, carpeta: s.folder, destino: s.target, keep: s.keep });
          audit.anotar({ quien: "programa", op: "copia.ejecutar", args: { origen: s.volume, destino: s.target }, ok: true });
        }
      } catch (e) { audit.anotar({ quien: "programa", op: s.kind, args: { volumen: s.volume }, ok: false, detalle: e.message }); }
    }
    guardar();
  }

  return { atender, vigilar, programas, ctx };
}

/* ---------------- servidor ---------------- */
function servir(motor) {
  const TOKEN = process.env.SOTOS_STORAGE_TOKEN || "";
  const tcp = process.env.SOTOS_STORAGE_PORT ? Number(process.env.SOTOS_STORAGE_PORT) : null;
  if (tcp && TOKEN.length < 24) { console.error("[almacen] En modo TCP hace falta SOTOS_STORAGE_TOKEN (24+ caracteres)"); process.exit(2); }
  const okTok = (h) => { if (!tcp) return true; const a = Buffer.from(String(h || "").replace(/^Bearer /, "")), b = Buffer.from(TOKEN); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  const srv = http.createServer((req, res) => {
    const send = (status, body) => { res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
    if (req.method !== "POST" || req.url !== "/op") return send(404, { ok: false, error: "No existe" });
    if (!okTok(req.headers.authorization)) return send(401, { ok: false, error: "token" });
    let raw = ""; req.setEncoding("utf8");
    req.on("data", d => { raw += d; if (raw.length > 256 * 1024) req.destroy(); });
    req.on("end", async () => {
      let body; try { body = JSON.parse(raw || "{}"); } catch { return send(400, { ok: false, error: "JSON no válido" }); }
      const quien = String(req.headers["x-sotos-quien"] || "?").slice(0, 120);
      const r = await motor.atender(body, quien); send(r.status, r.body);
    });
  });
  if (tcp) srv.listen(tcp, "127.0.0.1", () => console.log(`[almacen] Motor de almacenamiento en http://127.0.0.1:${tcp}${modoPrueba() ? " (MODO DE PRUEBA: no toca discos)" : ""}`));
  else {
    const sock = process.env.SOTOS_STORAGE_SOCKET || "/run/sotos-storage/motor.sock";
    fs.mkdirSync(path.dirname(sock), { recursive: true }); try { fs.unlinkSync(sock); } catch {}
    srv.listen(sock, () => {
      fs.chmodSync(sock, 0o660); if (process.env.SOTOS_STORAGE_GID) fs.chownSync(sock, process.getuid?.() ?? 0, Number(process.env.SOTOS_STORAGE_GID));
      console.log(`[almacen] Motor de almacenamiento en ${sock}${modoPrueba() ? " (MODO DE PRUEBA)" : ""}`);
    });
  }
  return srv;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"))) {
  const motor = crearMotor();
  servir(motor);
  const tick = async () => { await motor.programas().catch(() => {}); };
  setInterval(tick, 60e3).unref?.();
  setInterval(() => motor.vigilar().catch(() => {}), Number(process.env.SOTOS_STORAGE_WATCH_MIN || 10) * 60e3);
  setTimeout(() => motor.vigilar().catch(() => {}), 5e3);
}
