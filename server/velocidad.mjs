/* ============================================================
   Sotos — Prueba de velocidad entre tu equipo y este servidor (no hacia internet)
     GET  /api/velocidad/ping              respuesta mínima (para medir la latencia)
     GET  /api/velocidad/bajada?mb=25      bytes aleatorios (no se pueden comprimir en el camino)
     POST /api/velocidad/subida            el servidor lee y descarta lo que llega; responde cuántos bytes y en cuánto tiempo
   Con sesión iniciada y con límite de pruebas, para que nadie la use para saturar el servidor.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import crypto from "node:crypto";
import { fail, json, rateLimit } from "./http.mjs";
import { requireUser } from "./auth.mjs";

const MAX_MB = 200, CHUNK = 256 * 1024;
const HDR = { "cache-control": "no-store, no-transform", "content-encoding": "identity", "x-content-type-options": "nosniff" };

export async function handleVelocidad(req, res, rest) {
  const u = requireUser(req), what = rest[0];
  if (what === "ping" && req.method === "GET") { res.writeHead(200, { ...HDR, "content-type": "application/json" }); return res.end(`{"t":${Date.now()}}`); }
  if (what === "bajada" && req.method === "GET") {
    rateLimit("velocidad:" + u.id, 120, 10 * 60e3);
    const mb = Math.max(1, Math.min(MAX_MB, Number(new URL(req.url, "http://x").searchParams.get("mb")) || 10));
    let left = mb * 1024 * 1024;
    res.writeHead(200, { ...HDR, "content-type": "application/octet-stream", "content-length": left });
    const pump = () => {
      while (left > 0) {
        const n = Math.min(CHUNK, left); left -= n;
        if (!res.write(crypto.randomBytes(n))) return res.once("drain", pump); // un trozo nuevo cada vez: write no copia el búfer
      }
      res.end();
    };
    req.on("close", () => { left = 0; });
    return pump();
  }
  if (what === "subida" && req.method === "POST") {
    rateLimit("velocidad:" + u.id, 120, 10 * 60e3);
    const t0 = process.hrtime.bigint(); let bytes = 0;
    await new Promise((ok, bad) => {
      req.on("data", d => { bytes += d.length; if (bytes > MAX_MB * 1024 * 1024) { req.destroy(); bad(Object.assign(new Error("Demasiado grande"), { status: 413 })); } });
      req.on("end", ok); req.on("error", bad);
    }).catch(e => fail(e.status || 400, e.message));
    return json(res, 200, { bytes, ms: Number(process.hrtime.bigint() - t0) / 1e6 });
  }
  fail(404, "No existe");
}
