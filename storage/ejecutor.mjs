/* ============================================================
   Sotos Storage Engine — ejecutor
   Corre SOLO binarios de una lista fija, por ruta absoluta (nunca el PATH), sin shell, con el entorno
   vacío, tiempo máximo y salida limitada. Las claves viajan por stdin, nunca como argumento.
   Modo de prueba (SOTOS_STORAGE_MOCK=<carpeta de muestras>): no ejecuta nada; responde con las
   muestras guardadas y anota cada orden, para probar el motor en cualquier sistema.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";

const DIRS = ["/usr/sbin", "/usr/bin", "/sbin", "/bin"];
export const BINARIOS = ["lsblk", "findmnt", "blkid", "smartctl", "mdadm", "parted", "partprobe", "wipefs", "mkfs.ext4", "mkfs.btrfs",
  "btrfs", "mount", "umount", "systemctl", "udevadm", "useradd", "userdel", "groupadd", "groupdel", "gpasswd", "chpasswd", "smbpasswd", "smbstatus",
  "smbcontrol", "testparm", "setfacl", "getfacl", "setquota", "repquota", "rsync", "ssh-keygen", "df", "cp", "sshd", "mkdir", "chown", "chmod"];

const MOCK = process.env.SOTOS_STORAGE_MOCK ? path.resolve(process.env.SOTOS_STORAGE_MOCK) : null;
export const modoPrueba = () => !!MOCK;
export const registro = []; // órdenes ejecutadas en modo de prueba

const cache = new Map();
function ruta(bin) {
  if (!BINARIOS.includes(bin)) throw Object.assign(new Error(`Herramienta no permitida: ${bin}`), { status: 500 });
  if (MOCK) return bin;
  if (cache.has(bin)) return cache.get(bin);
  for (const d of DIRS) { const p = path.join(d, bin); try { fs.accessSync(p, fs.constants.X_OK); cache.set(bin, p); return p; } catch {} }
  throw Object.assign(new Error(`Falta la herramienta ${bin} (instala el paquete correspondiente)`), { status: 503 });
}

/** muestra para una orden en modo de prueba: muestras/<bin>[__<arg>…].txt, la más específica que exista */
function muestra(bin, args) {
  const clean = args.map(a => String(a).replace(/^\/dev\//, "").replace(/[^a-z0-9.-]+/gi, "_")).filter(Boolean);
  for (let n = Math.min(clean.length, 4); n >= 0; n--) {
    const f = path.join(MOCK, [bin, ...clean.slice(0, n)].join("__") + ".txt");
    if (fs.existsSync(f)) return fs.readFileSync(f, "utf8");
  }
  return "";
}

/** ejecuta; devuelve { code, out, err }. No lanza si el código ≠ 0 (smartctl usa bits de estado) */
export function ejecutar(bin, args = [], { stdin = null, timeout = 120000, max = 8 * 1024 * 1024 } = {}) {
  const exe = ruta(bin);
  if (!Array.isArray(args) || args.some(a => typeof a !== "string" || a.includes("\0"))) throw new Error("Argumentos no válidos");
  if (MOCK) { registro.push({ bin, args: [...args], stdin: stdin != null }); return Promise.resolve({ code: 0, out: muestra(bin, args), err: "" }); }
  return new Promise((resolve) => {
    const p = execFile(exe, args, { timeout, maxBuffer: max, env: { PATH: DIRS.join(":"), LANG: "C.UTF-8", LC_ALL: "C.UTF-8" }, shell: false, windowsHide: true },
      (e, out, err) => resolve({ code: e ? (typeof e.code === "number" ? e.code : 1) : 0, out: String(out), err: String(err || (e && !e.code ? e.message : "")) }));
    if (stdin != null) p.stdin.end(stdin); else p.stdin.end();
  });
}

/** igual que ejecutar, pero falla si el código no es 0 */
export async function correr(bin, args, opts) {
  const r = await ejecutar(bin, args, opts);
  if (r.code !== 0) throw Object.assign(new Error(`${bin} falló: ${(r.err || r.out).trim().split("\n").slice(-2).join(" ").slice(0, 300) || "código " + r.code}`), { status: 500 });
  return r.out;
}
