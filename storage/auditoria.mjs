/* ============================================================
   Sotos Storage Engine — registro de operaciones administrativas
   Una línea JSON por operación (quién, qué, con qué datos, resultado). Cada línea lleva el hash
   de la anterior: si alguien borra o cambia una línea, la cadena se rompe y verificar() lo dice.
   Las claves nunca se escriben (se reemplazan por «***»).
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const SECRET_KEYS = /clave|password|contrasena|secret|token/i;
const limpiar = (v) => v && typeof v === "object" ? Array.isArray(v) ? v.map(limpiar) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SECRET_KEYS.test(k) ? "***" : limpiar(x)])) : v;
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

export function crearAuditoria(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o750 });
  let prev = "0".repeat(64);
  try { const lines = fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean); if (lines.length) prev = JSON.parse(lines.at(-1)).hash; } catch {}
  return {
    anotar({ quien, op, args, ok, detalle }) {
      const e = { t: new Date().toISOString(), quien: quien || "?", op, args: limpiar(args || {}), ok: !!ok, detalle: detalle ? String(detalle).slice(0, 500) : undefined, prev };
      e.hash = sha(prev + JSON.stringify({ ...e, hash: undefined }));
      fs.appendFileSync(file, JSON.stringify(e) + "\n", { mode: 0o640 });
      prev = e.hash; return e;
    },
    leer(n = 200) {
      try { return fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean).slice(-Math.min(Math.max(1, n), 2000)).map(l => JSON.parse(l)).reverse(); } catch { return []; }
    },
    verificar() {
      let p = "0".repeat(64), n = 0;
      let lines = []; try { lines = fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean); } catch { return { ok: true, n: 0 }; }
      for (const l of lines) {
        let e; try { e = JSON.parse(l); } catch { return { ok: false, n, error: `Línea ${n + 1} dañada` }; }
        if (e.prev !== p || sha(p + JSON.stringify({ ...e, hash: undefined })) !== e.hash) return { ok: false, n, error: `La cadena se rompe en la línea ${n + 1}` };
        p = e.hash; n++;
      }
      return { ok: true, n };
    },
  };
}
