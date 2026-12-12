/* ============================================================
   Sotos — Contenedores: ver los contenedores de Docker del servidor y manejar los que instaló Sotos
   Solo administradores. Todo pasa por docker.mjs (ayudante o directo) y su política (docker-politica.mjs):
     GET  /api/contenedores                    lista (todos, solo lectura) + uso de CPU y memoria
     POST /api/contenedores/<nombre>/<accion>  start | stop | restart  (solo los de Sotos)
     GET  /api/contenedores/<nombre>/registro?lineas=200   últimas líneas del registro (solo los de Sotos)
   Los contenedores ajenos (otros programas del equipo, o el propio Sotos si corre en Docker) se ven pero
   no se tocan: así un clic no puede apagar la nube entera ni algo que no instaló Sotos.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import { fail, json, rateLimit } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { dockerRun, dockerInfo } from "./docker.mjs";
import { MANAGED } from "./docker-politica.mjs";

const FMT = "{{json .}}";
function requireAdmin(req) { const u = requireUser(req); if (u.role !== "admin") fail(403, "Los contenedores los administra solo un administrador"); return u; }

/** una línea JSON por contenedor (formato de «docker ps --format {{json .}}») → lo que muestra la app */
export function parsePs(out) {
  return String(out || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).map(c => {
    const name = String(c.Names || "").split(",")[0];
    const state = String(c.State || "").toLowerCase() || (/^up/i.test(c.Status || "") ? "running" : "exited");
    return { id: String(c.ID || "").slice(0, 12), name, image: c.Image || "", state, status: c.Status || "", ports: c.Ports || "", created: c.CreatedAt || "", managed: MANAGED(name) };
  }).sort((a, b) => (b.managed - a.managed) || a.name.localeCompare(b.name));
}
/** «docker stats --no-stream --format {{json .}}» → { nombre: { cpu, mem, memPct } } */
export function parseStats(out) {
  const m = {};
  for (const l of String(out || "").split("\n")) { let s; try { s = JSON.parse(l); } catch { continue; } if (s?.Name) m[s.Name] = { cpu: s.CPUPerc || null, mem: s.MemUsage || null, memPct: s.MemPerc || null }; }
  return m;
}

export async function handleContenedores(req, res, rest) {
  const u = requireAdmin(req), [name, action] = rest;
  const info = dockerInfo();
  if (req.method === "GET" && !name) {
    if (info.mode === "cerrado" || info.mode === "mal-configurado") return json(res, 200, { mode: info.mode, error: info.error, items: [] });
    const ps = await dockerRun(["ps", "-a", "--no-trunc", "--format", FMT]);
    if (!ps.ok) return json(res, 200, { mode: info.mode, error: /not found|no se reconoce|ENOENT|cannot find/i.test(ps.err) ? "Docker no está instalado en este servidor" : /daemon|connect/i.test(ps.err) ? "Docker está instalado pero no está encendido" : (ps.err || "Docker no respondió").trim().slice(0, 300), items: [] });
    const items = parsePs(ps.out);
    const st = items.some(c => c.state === "running") ? parseStats((await dockerRun(["stats", "--no-stream", "--no-trunc", "--format", FMT])).out) : {};
    return json(res, 200, { mode: info.mode, error: null, items: items.map(c => ({ ...c, ...(st[c.name] || {}) })) });
  }
  if (typeof name !== "string" || !MANAGED(name)) fail(403, "Ese contenedor no lo instaló Sotos: se puede ver, pero no manejar desde aquí");
  if (req.method === "POST" && ["start", "stop", "restart"].includes(action)) {
    rateLimit("contenedores:" + u.id, 30, 60e3);
    const r = await dockerRun([action, name]);
    if (!r.ok) fail(502, (r.err || "Docker no pudo hacerlo").trim().slice(0, 300));
    console.log(`[contenedores] ${u.email}: ${action} ${name}`);
    return json(res, 200, { ok: true, name, action });
  }
  if (req.method === "GET" && action === "registro") {
    const n = Math.max(1, Math.min(2000, Number(new URL(req.url, "http://x").searchParams.get("lineas")) || 200));
    const r = await dockerRun(["logs", "--tail", String(n), "--timestamps", "--", name]);
    if (!r.ok) fail(502, (r.err || "Docker no respondió").trim().split("\n").pop().slice(0, 300));
    // docker manda el registro del programa por stdout y stderr: se juntan en orden de hora
    const lines = (r.out + "\n" + r.err).split("\n").filter(Boolean).sort().slice(-n);
    return json(res, 200, { name, lines });
  }
  fail(404, "No existe");
}
