/* ============================================================
   Sotos Storage Engine — validación de dispositivos y rutas
   Un dispositivo solo se acepta si: tiene forma de nombre del kernel (/dev/sdb, /dev/nvme1n1p2…),
   existe en el inventario actual (lsblk) con el tipo esperado y, para operaciones que borran:
     · no pertenece al disco del sistema (el que tiene /, /boot, /usr, /var o swap) — sin excepción
     · ni él ni sus particiones están montados
     · no es miembro de un RAID activo ni de un pool Btrfs montado
   Las rutas de datos solo pueden vivir dentro de la raíz de volúmenes, sin «..» ni enlaces que salgan.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";

export const DEV_RE = /^\/dev\/(sd[a-z]{1,2}|vd[a-z]{1,2}|xvd[a-z]{1,2}|nvme\d{1,2}n\d{1,2}|mmcblk\d{1,2}|md\d{1,3})(p?\d{1,3})?$/;
export const NAME_RE = /^[a-z][a-z0-9_]{0,31}$/; // volúmenes, pools, carpetas compartidas, usuarios
// /boot/firmware: partición de arranque de Raspberry Pi OS (y de Ubuntu para Raspberry)
const SYSTEM_MOUNTS = new Set(["/", "/boot", "/boot/efi", "/boot/firmware", "/usr", "/var", "/home", "[SWAP]"]);

export class Rechazo extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
const no = (m, s) => { throw new Rechazo(m, s); };

/** índice del inventario: por ruta, con los discos del sistema marcados */
export function indexar(devs) {
  const by = new Map(devs.map(d => [d.path, d]));
  const rootOf = (d) => { let x = d; while (x?.parent && by.get(x.parent)) x = by.get(x.parent); return x; };
  const desc = (d) => { const out = []; const go = (p) => { const x = by.get(p); if (!x) return; out.push(x); x.children.forEach(go); }; d.children.forEach(go); return out; };
  // disco del sistema: cualquier disco con un descendiente montado en una ruta del sistema
  const system = new Set();
  for (const d of devs) if (d.mountpoints.some(m => SYSTEM_MOUNTS.has(m))) { let x = d; while (x) { system.add(x.path); x = x.parent ? by.get(x.parent) : null; } }
  // los RAID que viven en un disco del sistema marcan a todos sus miembros
  for (const d of devs) if (/^raid/.test(d.type) && system.has(d.path)) for (const m of devs) if (m.children.includes(d.path)) system.add(rootOf(m).path);
  return { devs, by, system, rootOf, desc };
}

/** valida un dispositivo para una operación; devuelve el registro del inventario */
export function validarDispositivo(inv, dev, { tipos = ["disk", "part"], destructivo = false } = {}) {
  if (typeof dev !== "string" || !DEV_RE.test(dev)) no("Dispositivo no válido");
  const d = inv.by.get(dev); if (!d) no("Ese dispositivo no está conectado", 404);
  if (!tipos.some(t => t === d.type || (t === "raid" && /^raid/.test(d.type)))) no(`${dev} no es del tipo esperado (${tipos.join(" o ")})`);
  if (destructivo) {
    if (inv.system.has(d.path) || inv.system.has(inv.rootOf(d).path)) no(`${dev} es el disco del sistema: nunca se modifica`, 403);
    const tree = [d, ...inv.desc(d)];
    const mounted = tree.find(x => x.mountpoints.length); if (mounted) no(`${mounted.path} está montado en ${mounted.mountpoints[0]}; desmóntalo primero`, 409);
    const inRaid = tree.find(x => x.children.some(c => /^raid/.test(inv.by.get(c)?.type || ""))); if (inRaid) no(`${inRaid.path} es parte de un RAID activo`, 409);
    if (d.fstype === "btrfs" && inv.devs.some(x => x.uuid && x.uuid === d.uuid && x.mountpoints.length)) no(`${dev} es parte de un pool Btrfs montado`, 409);
  }
  return d;
}

export function validarNombre(n, que = "El nombre") {
  if (typeof n !== "string" || !NAME_RE.test(n)) no(`${que} solo puede tener minúsculas, números y _ (empieza por letra, máx. 32)`);
  return n;
}

/** ruta dentro de la raíz de volúmenes (sin escapar por «..» ni enlaces simbólicos) */
export function validarRuta(base, rel, { existe = true } = {}) {
  if (typeof rel !== "string" || rel.length > 4096 || rel.includes("\0")) no("Ruta no válida");
  const abs = path.resolve(base, "." + path.posix.sep + rel.replace(/^\/+/, ""));
  if (abs !== base && !abs.startsWith(base + path.sep)) no("La ruta sale de los volúmenes", 403);
  if (existe) {
    let real; try { real = fs.realpathSync(abs); } catch { no("Esa ruta no existe", 404); }
    if (real !== base && !real.startsWith(base + path.sep)) no("La ruta apunta fuera de los volúmenes", 403);
    return real;
  }
  return abs;
}

/** tamaño en bytes (número entero positivo con un límite razonable) */
export function validarBytes(n) {
  const v = Number(n); if (!Number.isSafeInteger(v) || v < 0 || v > 2 ** 60) no("Tamaño no válido"); return v;
}
