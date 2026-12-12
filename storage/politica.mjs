/* ============================================================
   Sotos Storage Engine — lista explícita de operaciones permitidas
   Lo que no está aquí no existe: la interfaz no puede mandar órdenes, solo el nombre de una operación
   y sus datos. Cada operación valida sus datos y arma la orden con argumentos fijos.
   · lee: solo consulta (no se anota en el registro)
   · destructiva: borra o reescribe datos → exige confirmación en dos pasos (ver motor.mjs)
   Rutas configurables (para pruebas): SOTOS_STORAGE_VOLUMES, _ETC, _STATE, _SYS.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { ejecutar, correr } from "./ejecutor.mjs";
import { parseLsblk, parseFindmnt, parseSmart, parseMdstat, parseMdadmExport, parseBtrfsShow, parseBtrfsStats, parseSubvolumes, parseSmbstatus, parseGetfacl } from "./lectores.mjs";
import { indexar, validarDispositivo, validarNombre, validarRuta, validarBytes, Rechazo, DEV_RE } from "./dispositivos.mjs";

export const VOL = path.resolve(process.env.SOTOS_STORAGE_VOLUMES || "/srv/sotos/volumenes");
export const ETC = path.resolve(process.env.SOTOS_STORAGE_ETC || "/etc");
export const STATE_DIR = path.resolve(process.env.SOTOS_STORAGE_STATE || "/var/lib/sotos-storage");
const SYS = path.resolve(process.env.SOTOS_STORAGE_SYS || "/sys");
const PROTECT = (process.env.SOTOS_STORAGE_PROTECT || "").split(path.delimiter).filter(Boolean).map(p => path.resolve(p)); // p. ej. los datos de Sotos
export const NAS_GROUP = "sotos-nas", SFTP_GROUP = "sotos-sftp";
const RESERVED = new Set(["root", "daemon", "bin", "sys", "sync", "games", "man", "lp", "mail", "news", "uucp", "proxy", "www_data", "backup", "list", "irc", "nobody", "systemd", "sshd", "sotos", "sotos_nas", "sotos_sftp", "messagebus", "_apt"]);
const no = (m, s) => { throw new Rechazo(m, s); };

/* ---------------- estado propio (programas, destinos, carpetas compartidas) ---------------- */
const STATE_FILE = path.join(STATE_DIR, "estado.json");
export function cargarEstado() {
  try { return { shares: {}, groups: [], schedules: [], targets: {}, history: [], alerts: {}, ...JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) }; }
  catch { return { shares: {}, groups: [], schedules: [], targets: {}, history: [], alerts: {} }; }
}
export function guardarEstado(st) {
  fs.mkdirSync(STATE_DIR, { recursive: true, mode: 0o750 });
  const tmp = STATE_FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(st, null, 1), { mode: 0o640 }); fs.renameSync(tmp, STATE_FILE);
}

/* ---------------- lectura del sistema ---------------- */
export async function inventario() { return indexar(parseLsblk(await correr("lsblk", ["-J", "-b", "-O"]))); }
export async function montajes() { return parseFindmnt(await correr("findmnt", ["-J", "-b", "-l", "-o", "TARGET,SOURCE,FSTYPE,SIZE,USED,AVAIL,OPTIONS"])); }
const mdstat = () => { try { return parseMdstat(fs.readFileSync(path.join(process.env.SOTOS_STORAGE_PROC || "/proc", "mdstat"), "utf8")); } catch { return []; } };

/** volúmenes de Sotos: lo montado directamente bajo VOL */
export async function volumenes() {
  return (await montajes()).map(m => ({ ...m, target: path.resolve(m.target) })).filter(m => path.dirname(m.target) === VOL).map(m => ({ ...m, name: path.basename(m.target) }));
}
async function volumen(name, { btrfs = false } = {}) {
  validarNombre(name, "El volumen");
  const v = (await volumenes()).find(x => x.name === name); if (!v) no(`El volumen ${name} no está montado`, 404);
  if (btrfs && v.fstype !== "btrfs") no(`${name} no es Btrfs: las instantáneas y los pools necesitan Btrfs`, 409);
  return v;
}

/* usuarios y grupos: solo los de Sotos (grupo sotos-nas o grupos creados aquí) */
function etc(file) { try { return fs.readFileSync(path.join(ETC, file), "utf8").split("\n").filter(Boolean).map(l => l.split(":")); } catch { return []; } }
function grupos() { return etc("group").map(g => ({ name: g[0], gid: +g[2], members: (g[3] || "").split(",").filter(Boolean) })); }
function nasGid() { return grupos().find(g => g.name === NAS_GROUP)?.gid ?? null; }
export function usuariosNas() {
  const gid = nasGid(), gs = grupos();
  return etc("passwd").filter(u => gid != null && +u[3] === gid).map(u => ({ name: u[0], uid: +u[2], fullName: (u[4] || "").split(",")[0] || null, groups: gs.filter(g => g.members.includes(u[0])).map(g => g.name), sftp: gs.find(g => g.name === SFTP_GROUP)?.members.includes(u[0]) || false }));
}
const esUsuarioNas = (u) => usuariosNas().some(x => x.name === u);
function validarUsuario(u, { existe = true } = {}) {
  validarNombre(u, "El usuario"); if (RESERVED.has(u)) no("Ese nombre está reservado por el sistema");
  if (existe && !esUsuarioNas(u)) no(`${u} no es un usuario del NAS`, 404);
  return u;
}
function validarGrupo(g, st) { if (g === NAS_GROUP) return g; validarNombre(g, "El grupo"); if (g !== NAS_GROUP && !st.groups.includes(g)) no(`${g} no es un grupo del NAS`, 404); return g; }
function validarSujeto(s, st) { // "usuario" o "@grupo"
  if (typeof s !== "string") no("Usuario o grupo no válido");
  return s.startsWith("@") ? "@" + validarGrupo(s.slice(1), st) : validarUsuario(s);
}

/* ---------------- unidades de montaje de systemd ---------------- */
const unitName = (where) => where.replace(/^\/+/, "").split("/").map(p => p.replace(/[^A-Za-z0-9:_.]/g, c => "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0"))).join("-") + ".mount";
const unitPath = (u) => path.join(ETC, "systemd", "system", u);

/* ---------------- Samba: /etc/samba/sotos.conf se regenera entero desde el estado ---------------- */
const clean = (s, n = 120) => String(s ?? "").replace(/[\r\n\[\]=;#\\]/g, " ").trim().slice(0, n);
export function smbConf(st) {
  const head = "# Generado por Sotos Storage Engine — no editar a mano (se reescribe).\n# Inclúyelo en smb.conf con: include = /etc/samba/sotos.conf\n";
  return head + Object.entries(st.shares).sort().map(([n, s]) => {
    const subj = (l) => l.map(x => x.startsWith("@") ? "@" + x.slice(1) : x).join(" ");
    const all = [...new Set([...s.read, ...s.write])];
    return [`\n[${n}]`, `   path = ${path.join(VOL, s.volume, s.folder || "")}`, `   comment = ${clean(s.comment)}`, "   browseable = yes", "   guest ok = no",
      `   read only = ${s.write.length ? "no" : "yes"}`, all.length ? `   valid users = ${subj(all)}` : "   valid users = @" + NAS_GROUP,
      s.write.length ? `   write list = ${subj(s.write)}` : null,
      "   inherit acls = yes", "   create mask = 0660", "   directory mask = 2770", "   smb encrypt = desired",
      s.recycle ? "   vfs objects = recycle" : null, s.recycle ? "   recycle:repository = .papelera/%U" : null, s.recycle ? "   recycle:keeptree = yes" : null, s.recycle ? "   recycle:versions = yes" : null,
    ].filter(Boolean).join("\n");
  }).join("\n") + "\n";
}
async function aplicarSmb(st) {
  const file = path.join(ETC, "samba", "sotos.conf"); fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".nuevo"; fs.writeFileSync(tmp, smbConf(st));
  const t = await ejecutar("testparm", ["-s", "--suppress-prompt", tmp]);
  if (t.code !== 0) { fs.rmSync(tmp, { force: true }); no("Samba rechazó la configuración: " + (t.err || "").trim().split("\n").pop()); }
  fs.renameSync(tmp, file);
  await ejecutar("smbcontrol", ["all", "reload-config"]);
}

const ts = () => new Date().toISOString().replace(/[:]/g, "-").replace(/\..+/, "");
const NIVELES = { 1: 2, 5: 3, 6: 4, 10: 4 }, PERFILES = { single: 1, raid1: 2, raid1c3: 3, raid10: 4 };
const CADA = { hora: 3600e3, dia: 864e5, semana: 7 * 864e5 };
const ETIQUETA = /^[A-Za-z0-9_-]{1,16}$/;

/* ======================================================================
   OPERACIONES
   ====================================================================== */
export const OPS = {
  /* ---------- lectura ---------- */
  "estado": { lee: true, async run(a, { st }) {
    const tools = {}; for (const b of ["smartctl", "mdadm", "btrfs", "mkfs.ext4", "smbstatus", "setfacl", "rsync", "setquota"]) tools[b] = (await ejecutar(b, ["--version"]).catch(() => ({ code: 127 }))).code !== 127;
    let pub = null; try { pub = fs.readFileSync(path.join(ETC, "sotos-storage", "id_ed25519.pub"), "utf8").trim(); } catch {}
    return { volumesRoot: VOL, tools, sshKey: pub, alerts: Object.values(st.alerts).filter(x => !x.dismissed).length };
  } },
  "inventario": { lee: true, async run() {
    const inv = await inventario(), md = mdstat();
    return inv.devs.filter(d => d.type === "disk" || d.type === "part" || /^raid/.test(d.type)).map(d => ({ ...d, system: inv.system.has(d.path) || inv.system.has(inv.rootOf(d).path), raid: md.find(m => m.path === d.path) || null }));
  } },
  "smart": { lee: true, async run({ dev }) {
    validarDispositivo(await inventario(), dev, { tipos: ["disk"] });
    const r = await ejecutar("smartctl", ["-j", "-a", dev]); if (!r.out.trim()) no("smartctl no respondió para " + dev, 502);
    return parseSmart(r.out);
  } },
  "volumenes": { lee: true, async run() { return volumenes(); } },
  "raid": { lee: true, async run() {
    const arrs = mdstat();
    for (const a of arrs) { const r = await ejecutar("mdadm", ["--detail", "--export", a.path]); a.detail = parseMdadmExport(r.out); }
    return arrs;
  } },
  "pools": { lee: true, async run() {
    const pools = parseBtrfsShow(await correr("btrfs", ["filesystem", "show", "--raw"]));
    const vols = await volumenes();
    for (const p of pools) {
      const v = vols.find(x => x.fstype === "btrfs" && p.devices.some(d => d.path === x.source || x.source.startsWith(d.path + "[")));
      p.volume = v?.name || null;
      if (v) p.stats = parseBtrfsStats((await ejecutar("btrfs", ["device", "stats", v.target])).out);
    }
    return pools;
  } },
  "compartidos": { lee: true, async run(a, { st }) { return Object.entries(st.shares).map(([name, s]) => ({ name, ...s })); } },
  "sesiones": { lee: true, async run() { const r = await ejecutar("smbstatus", ["-j"]); return r.out.trim() ? parseSmbstatus(r.out) : { sessions: [], shares: [] }; } },
  "usuarios": { lee: true, async run(a, { st }) { return { users: usuariosNas(), groups: [NAS_GROUP, ...st.groups].map(g => ({ name: g, members: grupos().find(x => x.name === g)?.members || [] })) }; } },
  "acl": { lee: true, async run({ ruta }) { const p = validarRuta(VOL, ruta); return parseGetfacl(await correr("getfacl", ["-c", "-p", "--", p])); } },
  "cuotas": { lee: true, async run({ volumen: n }) {
    const v = await volumen(n);
    if (v.fstype === "btrfs") return { tipo: "btrfs", texto: (await ejecutar("btrfs", ["qgroup", "show", "--raw", "-re", v.target])).out };
    return { tipo: v.fstype, texto: (await ejecutar("repquota", ["-u", "-g", v.target])).out };
  } },
  "instantaneas": { lee: true, async run({ volumen: n }) {
    const v = await volumen(n, { btrfs: true });
    return parseSubvolumes((await correr("btrfs", ["subvolume", "list", "-o", "--sort=-gen", path.join(v.target, ".instantaneas")]).catch(() => ""))).map(s => ({ ...s, name: path.basename(s.path) }));
  } },
  "copias": { lee: true, async run(a, { st, trabajos }) { return { targets: Object.entries(st.targets).map(([name, t]) => ({ name, ...t })), schedules: st.schedules, history: st.history.slice(-100).reverse(), running: [...trabajos.values()] }; } },
  "alertas": { lee: true, async run(a, { st }) { return Object.values(st.alerts).sort((x, y) => y.last - x.last); } },
  "auditoria": { lee: true, async run({ n }, { audit }) { return { entries: audit.leer(Number(n) || 200), chain: audit.verificar() }; } },

  /* ---------- volúmenes ---------- */
  "volumen.montar": { async run({ dev, nombre }, { st }) {
    const inv = await inventario(); const d = validarDispositivo(inv, dev, { tipos: ["part", "disk", "raid"] });
    validarNombre(nombre, "El volumen");
    if (inv.system.has(d.path) || inv.system.has(inv.rootOf(d).path)) no("Ese es el disco del sistema", 403);
    if (d.mountpoints.length) no(`${dev} ya está montado en ${d.mountpoints[0]}`, 409);
    if (!["ext4", "btrfs", "xfs"].includes(d.fstype)) no(`${dev} no tiene un sistema de archivos compatible (ext4, Btrfs o XFS); formatéalo primero`, 409);
    if (!d.uuid) no("El dispositivo no tiene UUID");
    if ((await volumenes()).some(v => v.name === nombre)) no(`Ya hay un volumen llamado ${nombre}`, 409);
    const where = path.join(VOL, nombre), unit = unitName(where);
    fs.mkdirSync(where, { recursive: true });
    const opts = ["defaults", "noatime", "nofail", d.fstype === "btrfs" ? "compress=zstd:1" : null, d.fstype === "btrfs" ? "user_subvol_rm_allowed" : null].filter(Boolean).join(",");
    fs.writeFileSync(unitPath(unit), `# Sotos Storage Engine\n[Unit]\nDescription=Sotos volumen ${nombre}\n\n[Mount]\nWhat=/dev/disk/by-uuid/${d.uuid}\nWhere=${where}\nType=${d.fstype}\nOptions=${opts}\n\n[Install]\nWantedBy=multi-user.target\n`);
    await correr("systemctl", ["daemon-reload"]); await correr("systemctl", ["enable", "--now", unit]);
    return { volume: nombre, target: where, unit };
  } },
  "volumen.desmontar": { destructiva: true, confirmar: a => a.nombre, resumen: a => `Desmontar el volumen ${a.nombre}. Las carpetas compartidas que lo usen dejarán de verse.`, async run({ nombre }, { st }) {
    const v = await volumen(nombre);
    if (PROTECT.some(p => p === v.target || p.startsWith(v.target + path.sep))) no("Ese volumen guarda los datos de Sotos: no se puede desmontar desde aquí", 403);
    const used = Object.entries(st.shares).filter(([, s]) => s.volume === nombre).map(([n]) => n); if (used.length) no(`Primero quita las carpetas compartidas: ${used.join(", ")}`, 409);
    const unit = unitName(v.target);
    await correr("systemctl", ["disable", "--now", unit]); fs.rmSync(unitPath(unit), { force: true }); await correr("systemctl", ["daemon-reload"]);
    return { volume: nombre, unmounted: true };
  } },

  /* ---------- discos ---------- */
  "disco.particionar": { destructiva: true, confirmar: a => a.dev, resumen: a => `Borrar TODO lo que hay en ${a.dev} y crear una partición que ocupe el disco entero.`, async run({ dev }) {
    validarDispositivo(await inventario(), dev, { tipos: ["disk"], destructivo: true });
    await correr("wipefs", ["-a", dev]); await correr("parted", ["-s", "-a", "optimal", dev, "mklabel", "gpt", "mkpart", "sotos", "1MiB", "100%"]);
    await ejecutar("partprobe", [dev]); await ejecutar("udevadm", ["settle"]);
    return { dev, partitioned: true };
  } },
  "disco.formatear": { destructiva: true, confirmar: a => a.dev, resumen: a => `Formatear ${a.dev} como ${a.fs === "btrfs" ? "Btrfs" : "ext4"}. Se pierde todo su contenido.`, async run({ dev, fs: tipo, etiqueta }) {
    validarDispositivo(await inventario(), dev, { tipos: ["part", "disk", "raid"], destructivo: true });
    if (!["ext4", "btrfs"].includes(tipo)) no("Sistema de archivos: ext4 o btrfs");
    const label = etiqueta ? String(etiqueta) : "sotos"; if (!ETIQUETA.test(label)) no("La etiqueta: letras, números, - y _ (máx. 16)");
    if (tipo === "ext4") await correr("mkfs.ext4", ["-F", "-L", label, "-m", "1", "-E", "lazy_itable_init=1", dev], { timeout: 30 * 60e3 });
    else await correr("mkfs.btrfs", ["-f", "-L", label, dev], { timeout: 10 * 60e3 });
    return { dev, fs: tipo, label };
  } },
  "disco.limpiar": { destructiva: true, confirmar: a => a.dev, resumen: a => `Quitar las firmas de particiones y sistemas de archivos de ${a.dev} (deja el disco como nuevo).`, async run({ dev }) {
    validarDispositivo(await inventario(), dev, { tipos: ["disk", "part"], destructivo: true });
    await correr("wipefs", ["-a", dev]); return { dev, wiped: true };
  } },

  /* ---------- pools Btrfs ---------- */
  "pool.crear": { destructiva: true, confirmar: a => a.nombre, resumen: a => `Crear el pool ${a.nombre} (${a.perfil}) con ${(a.devs || []).join(", ")}. Se borra todo lo que haya en esos discos.`, async run({ nombre, perfil, devs }) {
    validarNombre(nombre, "El pool"); if (!(perfil in PERFILES)) no("Perfil: single, raid1, raid1c3 o raid10");
    if (!Array.isArray(devs) || new Set(devs).size !== devs.length || devs.length < PERFILES[perfil] || devs.length > 16) no(`${perfil} necesita al menos ${PERFILES[perfil]} discos distintos`);
    const inv = await inventario(); devs.forEach(d => validarDispositivo(inv, d, { tipos: ["disk", "part"], destructivo: true }));
    const meta = perfil === "single" ? (devs.length > 1 ? "raid1" : "dup") : perfil;
    await correr("mkfs.btrfs", ["-f", "-L", nombre, "-d", perfil, "-m", meta, ...devs], { timeout: 10 * 60e3 });
    return { pool: nombre, profile: perfil, devices: devs, next: "Monta el pool como volumen (cualquiera de sus discos)" };
  } },
  "pool.agregar": { destructiva: true, confirmar: a => a.dev, resumen: a => `Añadir ${a.dev} al pool del volumen ${a.volumen} y repartir los datos. Se borra lo que haya en ${a.dev}.`, async run({ volumen: n, dev }) {
    const v = await volumen(n, { btrfs: true }); validarDispositivo(await inventario(), dev, { tipos: ["disk", "part"], destructivo: true });
    await correr("btrfs", ["device", "add", "-f", dev, v.target]); await correr("btrfs", ["balance", "start", "--bg", "--full-balance", v.target]);
    return { volume: n, added: dev, balancing: true };
  } },
  "pool.verificar": { async run({ volumen: n }) { const v = await volumen(n, { btrfs: true }); await correr("btrfs", ["scrub", "start", v.target]); return { volume: n, scrub: "iniciado" }; } },
  "pool.verificacion": { lee: true, async run({ volumen: n }) { const v = await volumen(n, { btrfs: true }); return { texto: (await ejecutar("btrfs", ["scrub", "status", "-R", v.target])).out }; } },

  /* ---------- RAID (mdadm) ---------- */
  "raid.crear": { destructiva: true, confirmar: a => a.nombre, resumen: a => `Crear el RAID ${a.nivel} «${a.nombre}» con ${(a.devs || []).join(", ")}. Se borra todo lo que haya en esos discos.`, async run({ nombre, nivel, devs }) {
    validarNombre(nombre, "El RAID"); const lv = Number(nivel); if (!(lv in NIVELES)) no("Nivel: 1, 5, 6 o 10");
    if (!Array.isArray(devs) || new Set(devs).size !== devs.length || devs.length < NIVELES[lv] || devs.length > 16) no(`RAID ${lv} necesita al menos ${NIVELES[lv]} discos distintos`);
    const inv = await inventario(); devs.forEach(d => validarDispositivo(inv, d, { tipos: ["disk", "part"], destructivo: true }));
    let n = 0; while (inv.by.has(`/dev/md${n}`) && n < 127) n++;
    const md = `/dev/md${n}`;
    await correr("mdadm", ["--create", md, "--run", `--level=${lv}`, `--raid-devices=${devs.length}`, "--metadata=1.2", `--name=${nombre}`, "--bitmap=internal", ...devs], { timeout: 5 * 60e3 });
    // que el arreglo se reconozca al reiniciar
    const line = (await ejecutar("mdadm", ["--detail", "--brief", md])).out.trim();
    if (line) { const conf = path.join(ETC, "mdadm", "mdadm.conf"); fs.mkdirSync(path.dirname(conf), { recursive: true }); const cur = fs.existsSync(conf) ? fs.readFileSync(conf, "utf8") : ""; if (!cur.includes(line)) fs.appendFileSync(conf, `\n# Sotos: ${nombre}\n${line}\n`); }
    return { raid: md, level: lv, devices: devs, next: "Se está sincronizando; puedes formatearlo y montarlo ya" };
  } },
  "raid.agregar": { destructiva: true, confirmar: a => a.dev, resumen: a => `Añadir ${a.dev} a ${a.raid} (repuesto o reemplazo). Se borra lo que haya en ${a.dev}.`, async run({ raid, dev }) {
    const inv = await inventario(); validarDispositivo(inv, raid, { tipos: ["raid"] }); validarDispositivo(inv, dev, { tipos: ["disk", "part"], destructivo: true });
    await correr("mdadm", [raid, "--add", dev]); return { raid, added: dev };
  } },
  "raid.quitar": { destructiva: true, confirmar: a => a.dev, resumen: a => `Marcar ${a.dev} como fallado y sacarlo de ${a.raid}. El arreglo quedará degradado hasta añadir otro disco.`, async run({ raid, dev }) {
    validarDispositivo(await inventario(), raid, { tipos: ["raid"] }); if (typeof dev !== "string" || !DEV_RE.test(dev)) no("Dispositivo no válido");
    const a = mdstat().find(x => x.path === raid); if (!a || !a.members.some(m => m.dev === dev)) no(`${dev} no es miembro de ${raid}`, 404);
    await correr("mdadm", [raid, "--fail", dev]); await correr("mdadm", [raid, "--remove", dev]); return { raid, removed: dev };
  } },
  "raid.verificar": { async run({ raid }) {
    validarDispositivo(await inventario(), raid, { tipos: ["raid"] });
    const f = path.join(SYS, "block", path.basename(raid), "md", "sync_action"); fs.writeFileSync(f, "check\n"); return { raid, check: "iniciado" };
  } },

  /* ---------- usuarios y grupos del NAS ---------- */
  "usuario.crear": { async run({ usuario, nombre }) {
    validarUsuario(usuario, { existe: false }); if (etc("passwd").some(u => u[0] === usuario)) no("Ya existe un usuario con ese nombre en el sistema", 409);
    await correr("useradd", ["-M", "-N", "-g", NAS_GROUP, "-s", "/usr/sbin/nologin", "-d", "/nonexistent", "-c", clean(nombre || usuario, 60).replace(/[:,]/g, " "), usuario]);
    return { user: usuario };
  } },
  "usuario.clave": { async run({ usuario, clave }) {
    validarUsuario(usuario);
    if (typeof clave !== "string" || clave.length < 10 || clave.length > 128 || /[\r\n:\0]/.test(clave)) no("La clave: de 10 a 128 caracteres, sin saltos de línea ni «:»");
    await correr("chpasswd", [], { stdin: `${usuario}:${clave}\n` });
    await correr("smbpasswd", ["-a", "-s", usuario], { stdin: `${clave}\n${clave}\n` });
    return { user: usuario, password: "cambiada" };
  } },
  "usuario.borrar": { destructiva: true, confirmar: a => a.usuario, resumen: a => `Eliminar al usuario ${a.usuario} del NAS (sus archivos se quedan).`, async run({ usuario }) {
    validarUsuario(usuario); await ejecutar("smbpasswd", ["-x", usuario]); await correr("userdel", [usuario]); return { user: usuario, deleted: true };
  } },
  "grupo.crear": { async run({ grupo }, { st }) {
    validarNombre(grupo, "El grupo"); if (RESERVED.has(grupo) || grupos().some(g => g.name === grupo)) no("Ese grupo ya existe en el sistema", 409);
    await correr("groupadd", [grupo]); st.groups.push(grupo); return { group: grupo };
  } },
  "grupo.miembro": { async run({ grupo, usuario, accion }, { st }) {
    validarGrupo(grupo, st); validarUsuario(usuario); if (grupo === NAS_GROUP) no("Todos los usuarios del NAS ya están en sotos-nas");
    await correr("gpasswd", [accion === "quitar" ? "-d" : "-a", usuario, grupo]); return { group: grupo, user: usuario, action: accion === "quitar" ? "quitar" : "agregar" };
  } },
  "sftp.permitir": { async run({ usuario, activo }) {
    validarUsuario(usuario); await correr("gpasswd", [activo ? "-a" : "-d", usuario, SFTP_GROUP]); return { user: usuario, sftp: !!activo };
  } },

  /* ---------- carpetas compartidas (SMB) ---------- */
  "smb.guardar": { async run({ nombre, volumen: n, carpeta = "", comentario = "", lectura = [], escritura = [], papelera = true }, { st }) {
    validarNombre(nombre, "La carpeta compartida"); if (["global", "homes", "printers", "print_"].includes(nombre)) no("Ese nombre lo usa Samba");
    const v = await volumen(n); const dir = validarRuta(VOL, path.posix.join(n, String(carpeta)), { existe: false });
    if (!dir.startsWith(v.target)) no("La carpeta debe estar dentro del volumen", 403);
    if (!Array.isArray(lectura) || !Array.isArray(escritura) || lectura.length + escritura.length > 64) no("Listas de acceso no válidas");
    const read = lectura.map(s => validarSujeto(s, st)), write = escritura.map(s => validarSujeto(s, st));
    fs.mkdirSync(dir, { recursive: true });
    st.shares[nombre] = { volume: n, folder: path.relative(v.target, dir), comment: clean(comentario), read, write, recycle: !!papelera, updated: Date.now() };
    await aplicarSmb(st); return { share: nombre, path: dir };
  } },
  "smb.borrar": { destructiva: true, confirmar: a => a.nombre, resumen: a => `Dejar de compartir «${a.nombre}». Los archivos se quedan en el disco.`, async run({ nombre }, { st }) {
    validarNombre(nombre, "La carpeta compartida"); if (!st.shares[nombre]) no("No existe esa carpeta compartida", 404);
    delete st.shares[nombre]; await aplicarSmb(st); return { share: nombre, deleted: true };
  } },

  /* ---------- permisos (ACL) y cuotas ---------- */
  "acl.poner": { async run({ ruta, entradas, heredar = true, recursivo = false }, { st }) {
    const p = validarRuta(VOL, ruta); if (p === VOL) no("Elige una carpeta dentro de un volumen");
    if (!Array.isArray(entradas) || !entradas.length || entradas.length > 32) no("Indica de 1 a 32 permisos");
    const spec = entradas.map(e => {
      if (!/^(r|-)(w|-)(x|-)$/.test(e.permisos || "")) no("Permisos: como rwx, r-x, r-- o ---");
      if (e.tipo === "u") return `u:${validarUsuario(e.nombre)}:${e.permisos}`;
      if (e.tipo === "g") return `g:${validarGrupo(e.nombre, st)}:${e.permisos}`;
      no("Tipo: u (usuario) o g (grupo)");
    }).join(",");
    const base = [...(recursivo ? ["-R"] : []), "-m", spec, "--", p];
    await correr("setfacl", base, { timeout: 30 * 60e3 });
    if (heredar && fs.statSync(p).isDirectory()) await correr("setfacl", [...(recursivo ? ["-R"] : []), "-d", "-m", spec, "--", p], { timeout: 30 * 60e3 });
    return { path: p, entries: spec.split(",") };
  } },
  "cuota.poner": { async run({ volumen: n, tipo, nombre, bytes }, { st }) {
    const v = await volumen(n), b = validarBytes(bytes);
    if (v.fstype === "btrfs") {
      if (tipo !== "carpeta") no("En Btrfs la cuota se pone por carpeta (subvolumen)");
      const p = validarRuta(VOL, path.posix.join(n, String(nombre)));
      await ejecutar("btrfs", ["quota", "enable", v.target]);
      await correr("btrfs", ["qgroup", "limit", b ? String(b) : "none", p]);
    } else {
      if (tipo === "usuario") validarUsuario(nombre); else if (tipo === "grupo") validarGrupo(nombre, st); else no("En ext4 la cuota es por usuario o grupo");
      const kb = String(Math.ceil(b / 1024));
      await correr("setquota", [tipo === "grupo" ? "-g" : "-u", nombre, "0", kb, "0", "0", v.target]);
    }
    return { volume: n, type: tipo, name: nombre, bytes: b };
  } },
  "carpeta.crear": { async run({ volumen: n, nombre }) {
    const v = await volumen(n); validarNombre(nombre, "La carpeta");
    const p = path.join(v.target, nombre); if (fs.existsSync(p)) no("Ya existe", 409);
    if (v.fstype === "btrfs") await correr("btrfs", ["subvolume", "create", p]); else fs.mkdirSync(p);
    return { path: p, subvolume: v.fstype === "btrfs" };
  } },

  /* ---------- instantáneas (Btrfs) ---------- */
  "instantanea.crear": { async run({ volumen: n }) {
    const v = await volumen(n, { btrfs: true }); const dir = path.join(v.target, ".instantaneas"); fs.mkdirSync(dir, { recursive: true });
    const name = ts(); await correr("btrfs", ["subvolume", "snapshot", "-r", v.target, path.join(dir, name)]); return { volume: n, snapshot: name };
  } },
  "instantanea.borrar": { destructiva: true, confirmar: a => a.instantanea, resumen: a => `Borrar la instantánea ${a.instantanea} de ${a.volumen}.`, async run({ volumen: n, instantanea }) {
    const v = await volumen(n, { btrfs: true }); if (!/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d$/.test(String(instantanea))) no("Instantánea no válida");
    const p = path.join(v.target, ".instantaneas", instantanea); if (!fs.existsSync(p)) no("No existe", 404);
    await correr("btrfs", ["subvolume", "delete", p]); return { volume: n, deleted: instantanea };
  } },
  "instantanea.restaurar": { async run({ volumen: n, instantanea, ruta }) {
    const v = await volumen(n, { btrfs: true }); if (!/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d$/.test(String(instantanea))) no("Instantánea no válida");
    const snapRoot = path.join(v.target, ".instantaneas", instantanea);
    const src = validarRuta(snapRoot, String(ruta)); if (src === snapRoot) no("Elige un archivo o carpeta dentro de la instantánea");
    const rel = path.relative(snapRoot, src), dest0 = path.join(v.target, rel);
    const ext = path.extname(dest0), stem = dest0.slice(0, dest0.length - ext.length);
    let dest = `${stem} (restaurado ${instantanea.slice(0, 10)})${ext}`, k = 2; while (fs.existsSync(dest)) dest = `${stem} (restaurado ${instantanea.slice(0, 10)} ${k++})${ext}`;
    await correr("cp", ["-a", "--reflink=auto", "--", src, dest], { timeout: 60 * 60e3 });
    return { restored: path.relative(v.target, dest) }; // nunca sobrescribe: se restaura al lado
  } },
  "instantanea.programar": { async run({ volumen: n, cada, conservar }, { st }) {
    await volumen(n, { btrfs: true }); if (!(cada in CADA) && cada !== "nunca") no("Cada: hora, dia, semana o nunca");
    const keep = Math.min(500, Math.max(1, Number(conservar) || 24));
    st.schedules = st.schedules.filter(s => !(s.kind === "instantanea" && s.volume === n));
    if (cada !== "nunca") st.schedules.push({ kind: "instantanea", volume: n, every: cada, keep, last: 0 });
    return { volume: n, every: cada, keep };
  } },

  /* ---------- copias y replicación ---------- */
  "copia.destino": { async run({ nombre, tipo, volumen: n, carpeta = "copias", host, usuario, ruta, clavePublicaHost }, { st }) {
    validarNombre(nombre, "El destino");
    if (tipo === "volumen") { await volumen(n); validarRuta(VOL, path.posix.join(n, String(carpeta)), { existe: false }); st.targets[nombre] = { type: "volumen", volume: n, folder: String(carpeta) }; }
    else if (tipo === "remoto") {
      if (!/^[a-z0-9.-]{1,253}$/i.test(String(host)) || !/^[a-z_][a-z0-9_-]{0,31}$/.test(String(usuario)) || !/^\/[A-Za-z0-9._\/-]{1,200}$/.test(String(ruta)) || String(ruta).includes("..")) no("Servidor, usuario o ruta no válidos");
      if (!/^(ssh-ed25519|ecdsa-sha2-nistp256|ssh-rsa) [A-Za-z0-9+/=]{40,800}$/.test(String(clavePublicaHost || "").trim())) no("Pega la clave pública del servidor de destino (ssh-ed25519 AAAA…)");
      const kh = path.join(ETC, "sotos-storage", "known_hosts"); fs.mkdirSync(path.dirname(kh), { recursive: true });
      const lines = (fs.existsSync(kh) ? fs.readFileSync(kh, "utf8").split("\n") : []).filter(l => l && !l.startsWith(host + " "));
      fs.writeFileSync(kh, [...lines, `${host} ${String(clavePublicaHost).trim()}`].join("\n") + "\n", { mode: 0o644 });
      st.targets[nombre] = { type: "remoto", host, user: usuario, path: ruta };
    } else no("Tipo: volumen o remoto");
    return { target: nombre, ...st.targets[nombre] };
  } },
  "copia.ejecutar": { async run({ origen, carpeta = "", destino }, ctx) { return lanzarCopia(ctx, { origen, carpeta, destino }); } },
  "copia.programar": { async run({ origen, carpeta = "", destino, cada, conservar }, { st }) {
    await volumen(origen); if (!st.targets[destino]) no("Ese destino no existe", 404); if (!(cada in CADA) && cada !== "nunca") no("Cada: hora, dia, semana o nunca");
    st.schedules = st.schedules.filter(s => !(s.kind === "copia" && s.volume === origen && s.target === destino));
    if (cada !== "nunca") st.schedules.push({ kind: "copia", volume: origen, folder: String(carpeta), target: destino, every: cada, keep: Math.min(365, Math.max(1, Number(conservar) || 14)), last: 0 });
    return { ok: true };
  } },
  "alerta.descartar": { async run({ clave }, { st }) { if (!st.alerts[clave]) no("No existe esa alerta", 404); st.alerts[clave].dismissed = Date.now(); return { ok: true }; } },
};

/** copia con rsync: cada copia es una carpeta con fecha; lo que no cambió se enlaza con la anterior */
export async function lanzarCopia({ st, trabajos, guardar }, { origen, carpeta = "", destino, keep }) {
  const v = await volumen(origen); const src = validarRuta(VOL, path.posix.join(origen, String(carpeta)));
  const t = st.targets[destino]; if (!t) no("Ese destino no existe", 404);
  if ([...trabajos.values()].some(j => j.target === destino)) no("Ya hay una copia en curso hacia ese destino", 409);
  const name = ts(), id = destino + ":" + name, base = ["-aHAX", "--numeric-ids", "--delete-excluded", "--exclude=.instantaneas/", "--exclude=.papelera/"];
  const prev = st.history.filter(h => h.target === destino && h.ok).at(-1)?.name;
  let args;
  if (t.type === "volumen") {
    await volumen(t.volume); const root = validarRuta(VOL, path.posix.join(t.volume, t.folder), { existe: false }); fs.mkdirSync(root, { recursive: true });
    if (root.startsWith(src + path.sep) || root === src) no("El destino no puede estar dentro de lo que se copia", 409);
    args = [...base, ...(prev ? [`--link-dest=${path.join(root, prev)}`] : []), src + "/", path.join(root, name) + "/"];
  } else {
    const ssh = `ssh -i ${path.join(ETC, "sotos-storage", "id_ed25519")} -o UserKnownHostsFile=${path.join(ETC, "sotos-storage", "known_hosts")} -o StrictHostKeyChecking=yes -o BatchMode=yes`;
    args = [...base, "-e", ssh, ...(prev ? [`--link-dest=../${prev}`] : []), src + "/", `${t.user}@${t.host}:${t.path}/${name}/`];
  }
  const job = { id, target: destino, volume: origen, name, started: Date.now() }; trabajos.set(id, job);
  ejecutar("rsync", args, { timeout: 24 * 3600e3 }).then(r => {
    trabajos.delete(id);
    st.history.push({ target: destino, volume: origen, name, ok: r.code === 0 || r.code === 24, started: job.started, ended: Date.now(), error: r.code === 0 || r.code === 24 ? undefined : (r.err || "").trim().split("\n").pop()?.slice(0, 200) });
    if (st.history.length > 500) st.history = st.history.slice(-500);
    // retención local: se borran las copias más viejas que excedan «conservar»
    if (t.type === "volumen" && keep) {
      const root = path.join(VOL, t.volume, t.folder);
      const all = fs.readdirSync(root).filter(n => /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d$/.test(n)).sort();
      for (const old of all.slice(0, Math.max(0, all.length - keep))) fs.rmSync(path.join(root, old), { recursive: true, force: true });
    }
    guardar?.();
  });
  return { job: id, started: true };
}
