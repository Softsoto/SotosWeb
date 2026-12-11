/* ============================================================
   Sotos — puente con el motor de almacenamiento (Sotos Storage Engine, storage/motor.mjs)
   Sotos no toca discos: le pide operaciones al motor por su socket Unix. Solo administradores.
     GET  /api/almacen          ¿hay motor? (y en qué modo)
     POST /api/almacen/op       { op, args, confirmacion?, texto? } → lo que responda el motor
   Las operaciones destructivas vuelven con 428 { confirmar: { token, resumen, escribir } }: la interfaz
   muestra el resumen, pide escribir el disco o el nombre y repite la petición con el token.
   Cada 5 minutos lee las alertas del motor y avisa a los administradores de las nuevas.
   Variables: SOTOS_STORAGE_SOCKET (/run/sotos-storage/motor.sock) o, en desarrollo,
   SOTOS_STORAGE_URL=http://127.0.0.1:8794 + SOTOS_STORAGE_TOKEN.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import http from "node:http";
import fs from "node:fs";
import { db } from "./db.mjs";
import { fail, json, readJson, rateLimit } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { addNotification } from "./social.mjs";

const SOCKET = process.env.SOTOS_STORAGE_SOCKET || "/run/sotos-storage/motor.sock";
const URLD = (process.env.SOTOS_STORAGE_URL || "").trim(), TOKEN = process.env.SOTOS_STORAGE_TOKEN || "";
const modo = () => URLD ? "tcp" : fs.existsSync(SOCKET) ? "socket" : "ninguno";

/** llama al motor; devuelve { status, body } */
export function motor(body, quien) {
  return new Promise((resolve) => {
    const data = JSON.stringify(body);
    const base = { method: "POST", path: "/op", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data), "x-sotos-quien": quien || "sotos" }, timeout: 15 * 60e3 };
    let opts;
    if (URLD) { const u = new URL(URLD); if (!/^(127\.0\.0\.1|localhost|\[::1\])$/.test(u.hostname)) return resolve({ status: 500, body: { ok: false, error: "SOTOS_STORAGE_URL solo puede apuntar a este equipo" } }); opts = { ...base, hostname: u.hostname, port: u.port, headers: { ...base.headers, authorization: "Bearer " + TOKEN } }; }
    else opts = { ...base, socketPath: SOCKET };
    const req = http.request(opts, (res) => { let raw = ""; res.setEncoding("utf8"); res.on("data", d => { raw += d; }); res.on("end", () => { let b; try { b = JSON.parse(raw); } catch { b = { ok: false, error: "Respuesta no válida del motor" }; } resolve({ status: res.statusCode, body: b }); }); });
    req.on("timeout", () => req.destroy(new Error("El motor tardó demasiado")));
    req.on("error", (e) => resolve({ status: 503, body: { ok: false, error: modo() === "ninguno" ? "El motor de almacenamiento no está instalado en este servidor" : "No se pudo hablar con el motor: " + e.message } }));
    req.end(data);
  });
}

function requireAdmin(req) { const u = requireUser(req); if (u.role !== "admin") fail(403, "El almacenamiento lo administra solo un administrador"); return u; }

export async function handleAlmacen(req, res, rest) {
  const u = requireAdmin(req), sub = (Array.isArray(rest) ? rest.join("/") : rest) || "";
  if (req.method === "GET" && !sub) {
    const r = modo() === "ninguno" ? null : await motor({ op: "estado" }, u.email);
    return json(res, 200, { mode: modo(), ok: !!r?.body?.ok, engine: r?.body?.data || null, error: r && !r.body.ok ? r.body.error : null });
  }
  if (req.method === "POST" && sub === "op") {
    rateLimit("almacen:" + u.id, 120, 60e3);
    const b = await readJson(req);
    if (typeof b?.op !== "string" || b.op.length > 64) fail(400, "Operación no válida");
    const r = await motor({ op: b.op, args: b.args || {}, confirmacion: b.confirmacion, texto: b.texto }, u.email);
    return json(res, r.status, r.body);
  }
  fail(404, "No existe");
}

/* ---------------- alertas del motor → avisos a los administradores ---------------- */
db.exec(`CREATE TABLE IF NOT EXISTS storage_alerts_seen (key TEXT PRIMARY KEY, seen INTEGER NOT NULL)`);
export async function revisarAlertas() {
  if (modo() === "ninguno") return;
  const r = await motor({ op: "alertas" }, "sotos"); if (!r.body?.ok) return;
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND disabled = 0").all();
  const seen = db.prepare("SELECT 1 FROM storage_alerts_seen WHERE key = ?"), mark = db.prepare("INSERT OR REPLACE INTO storage_alerts_seen (key, seen) VALUES (?, ?)");
  const live = new Set();
  for (const a of r.body.data.filter(x => !x.dismissed)) {
    const key = a.key + ":" + a.level; live.add(key);
    if (seen.get(key)) continue;
    for (const ad of admins) addNotification(ad.id, { kind: "system", title: a.title, body: a.detail, link: { app: "almacen" } });
    mark.run(key, Date.now());
  }
  for (const row of db.prepare("SELECT key FROM storage_alerts_seen").all()) if (!live.has(row.key)) db.prepare("DELETE FROM storage_alerts_seen WHERE key = ?").run(row.key);
}
setInterval(() => revisarAlertas().catch(() => {}), 5 * 60e3).unref?.();
