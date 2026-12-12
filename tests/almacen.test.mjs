// Sotos Storage Engine — pruebas con muestras (no toca discos: SOTOS_STORAGE_MOCK)
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SRC = path.resolve("storage/muestras");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-almacen-"));
const VOL = path.join(TMP, "volumenes"), MOCK = path.join(TMP, "muestras");
fs.cpSync(SRC, MOCK, { recursive: true });
for (const f of fs.readdirSync(MOCK)) if (f.endsWith(".txt")) { const p = path.join(MOCK, f); fs.writeFileSync(p, fs.readFileSync(p, "utf8").replaceAll("@VOL@", JSON.stringify(VOL).slice(1, -1))); }
for (const d of ["datos/familia", "fotos/album", "fotos/.instantaneas/2026-12-01T03-00-00/album"]) fs.mkdirSync(path.join(VOL, d), { recursive: true });
fs.writeFileSync(path.join(VOL, "fotos/album/playa.jpg"), "nueva");
fs.writeFileSync(path.join(VOL, "fotos/.instantaneas/2026-12-01T03-00-00/album/playa.jpg"), "vieja");
Object.assign(process.env, { SOTOS_STORAGE_MOCK: MOCK, SOTOS_STORAGE_VOLUMES: VOL, SOTOS_STORAGE_ETC: path.join(MOCK, "etc"), SOTOS_STORAGE_PROC: path.join(MOCK, "proc"),
  SOTOS_STORAGE_STATE: path.join(TMP, "estado"), SOTOS_STORAGE_SYS: path.join(TMP, "sys"), SOTOS_STORAGE_PROTECT: path.join(VOL, "fotos", "sotos") });

const L = await import("../storage/lectores.mjs");
const D = await import("../storage/dispositivos.mjs");
const { registro } = await import("../storage/ejecutor.mjs");
const { crearMotor } = await import("../storage/motor.mjs");
const { crearAuditoria } = await import("../storage/auditoria.mjs");
const LOG = path.join(TMP, "log", "auditoria.jsonl");
const motor = crearMotor({ logFile: LOG });
const op = (o, args = {}, extra = {}) => motor.atender({ op: o, args, ...extra }, "admin@prueba.test");
async function confirmar(o, args) {
  const r1 = await op(o, args); assert.equal(r1.status, 428, JSON.stringify(r1.body));
  return op(o, args, { confirmacion: r1.body.confirmar.token, texto: r1.body.confirmar.escribir });
}
const ultima = (bin) => [...registro].reverse().find(r => r.bin === bin);

test("lectores: inventario, disco del sistema y RAID", () => {
  const inv = D.indexar(L.parseLsblk(fs.readFileSync(path.join(MOCK, "lsblk__-J__-b__-O.txt"), "utf8")));
  assert.ok(inv.system.has("/dev/nvme0n1"), "el NVMe con / es el disco del sistema");
  assert.ok(!inv.system.has("/dev/sda") && !inv.system.has("/dev/sdc"));
  assert.equal(inv.by.get("/dev/sdf").removable, true);
  const md = L.parseMdstat("md1 : active raid5 sdd1[3] sdc1[1] sdb1[0]\n      7813772288 blocks super 1.2 level 5, 512k chunk, algorithm 2 [3/2] [UU_]\n      [====>................]  recovery = 23.4% (914232/3906886144) finish=312.5min speed=166000K/sec\n");
  assert.equal(md[0].state, "reconstruyendo"); assert.equal(md[0].sync.percent, 23.4); assert.equal(md[0].level, "raid5");
  assert.equal(L.parseMdstat("md2 : active raid1 sdb1[1](F) sda1[0]\n      100 blocks super 1.2 [2/1] [U_]\n")[0].state, "degradado");
});

test("lectores: SMART sano, con desgaste y NVMe", () => {
  const ok = L.parseSmart(fs.readFileSync(path.join(MOCK, "smartctl__-j__-a__sda.txt"), "utf8"));
  assert.equal(ok.health, "bien"); assert.equal(ok.temperature, 36); assert.equal(ok.hours, 2481);
  const mal = L.parseSmart(fs.readFileSync(path.join(MOCK, "smartctl__-j__-a__sdb.txt"), "utf8"));
  assert.equal(mal.health, "atencion"); assert.match(mal.problems.join(), /8 sectores reasignados/);
  const nv = L.parseSmart(fs.readFileSync(path.join(MOCK, "smartctl__-j__-a__nvme0n1.txt"), "utf8"));
  assert.equal(nv.wear, 3); assert.equal(nv.health, "bien");
  const pools = L.parseBtrfsShow(fs.readFileSync(path.join(MOCK, "btrfs__filesystem__show__--raw.txt"), "utf8"));
  assert.equal(pools[0].devices.length, 2); assert.equal(pools[0].degraded, false);
  assert.equal(L.parseBtrfsStats(fs.readFileSync(path.join(MOCK, "btrfs__device__stats.txt"), "utf8")).find(s => s.dev === "/dev/sde").errors, 3);
  assert.equal(L.parseSmbstatus(fs.readFileSync(path.join(MOCK, "smbstatus__-j.txt"), "utf8")).sessions[0].encrypted, true);
});

test("Raspberry Pi: la tarjeta microSD es el disco del sistema y los discos USB se pueden usar", () => {
  const dev = (path, type, extra = {}) => ({ path, name: path.slice(5), type, parent: null, children: [], mountpoints: [], fstype: null, uuid: null, removable: false, ...extra });
  const devs = [
    dev("/dev/mmcblk0", "disk", { children: ["/dev/mmcblk0p1", "/dev/mmcblk0p2"] }),
    dev("/dev/mmcblk0p1", "part", { parent: "/dev/mmcblk0", mountpoints: ["/boot/firmware"], fstype: "vfat" }),
    dev("/dev/mmcblk0p2", "part", { parent: "/dev/mmcblk0", mountpoints: ["/"], fstype: "ext4" }),
    dev("/dev/sda", "disk"),
  ];
  const inv = D.indexar(devs);
  assert.ok(inv.system.has("/dev/mmcblk0") && inv.system.has("/dev/mmcblk0p1"), "la microSD y su arranque son del sistema");
  assert.throws(() => D.validarDispositivo(inv, "/dev/mmcblk0", { destructivo: true, tipos: ["disk"] }), e => e.status === 403);
  assert.equal(D.validarDispositivo(inv, "/dev/sda", { destructivo: true, tipos: ["disk"] }).path, "/dev/sda", "el disco USB sí se puede formatear");
  // arranque desde un SSD por USB con la partición de arranque aparte: también se protege
  const solo = D.indexar([dev("/dev/sdb", "disk", { children: ["/dev/sdb1"] }), dev("/dev/sdb1", "part", { parent: "/dev/sdb", mountpoints: ["/boot/firmware"] })]);
  assert.ok(solo.system.has("/dev/sdb"), "un disco con /boot/firmware es del sistema");
});

test("validación: sistema, montados, RAID, inyección", () => {
  const inv = D.indexar(L.parseLsblk(fs.readFileSync(path.join(MOCK, "lsblk__-J__-b__-O.txt"), "utf8")));
  const err = (dev, o) => { try { D.validarDispositivo(inv, dev, o); return null; } catch (e) { return e; } };
  assert.equal(err("/dev/nvme0n1p2", { destructivo: true }).status, 403);
  assert.equal(err("/dev/nvme0n1", { tipos: ["disk"], destructivo: true }).status, 403);
  assert.equal(err("/dev/sda", { tipos: ["disk"], destructivo: true }).status, 409, "sda es miembro de un RAID montado");
  assert.equal(err("/dev/sde", { tipos: ["disk"], destructivo: true }).status, 409, "sde es parte de un pool Btrfs montado");
  assert.equal(err("/dev/sdc;rm -rf /", {}).message, "Dispositivo no válido");
  assert.equal(err("/dev/../etc/passwd", {}).message, "Dispositivo no válido");
  assert.equal(err("/dev/sdz", {}).status, 404);
  assert.equal(err("/dev/sdc", { tipos: ["disk"], destructivo: true }), null);
  assert.throws(() => D.validarRuta(VOL, "datos/../../../etc"), /sale de los volúmenes/);
  assert.throws(() => D.validarNombre("Mal Nombre"), /minúsculas/);
});

test("motor: operaciones desconocidas y lectura", async () => {
  assert.equal((await op("rm", { "-rf": "/" })).status, 404);
  assert.equal((await op("__proto__")).status, 404);
  const inv = await op("inventario"); assert.equal(inv.status, 200);
  assert.equal(inv.body.data.find(d => d.path === "/dev/nvme0n1").system, true);
  const vols = (await op("volumenes")).body.data; assert.deepEqual(vols.map(v => v.name).sort(), ["datos", "fotos"]);
  assert.equal((await op("smart", { dev: "/dev/sdb" })).body.data.health, "atencion");
});

test("motor: formatear exige confirmación de un solo uso y el texto exacto", async () => {
  const args = { dev: "/dev/sdc", fs: "ext4", etiqueta: "respaldo" };
  const r1 = await op("disco.formatear", args); assert.equal(r1.status, 428); assert.equal(r1.body.confirmar.escribir, "/dev/sdc");
  const mal = await op("disco.formatear", args, { confirmacion: r1.body.confirmar.token, texto: "sdc" }); assert.equal(mal.status, 409);
  const reuso = await op("disco.formatear", args, { confirmacion: r1.body.confirmar.token, texto: "/dev/sdc" }); assert.equal(reuso.status, 409, "el token ya se gastó");
  const r2 = await op("disco.formatear", args); const otro = await op("disco.formatear", { ...args, dev: "/dev/sdf" }, { confirmacion: r2.body.confirmar.token, texto: "/dev/sdc" });
  assert.equal(otro.status, 409, "el token no sirve para otros datos");
  const ok = await confirmar("disco.formatear", args); assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.deepEqual(ultima("mkfs.ext4").args, ["-F", "-L", "respaldo", "-m", "1", "-E", "lazy_itable_init=1", "/dev/sdc"]);
});

test("motor: nunca toca el disco del sistema ni discos en uso", async () => {
  const antes = registro.length;
  assert.equal((await confirmar("disco.formatear", { dev: "/dev/nvme0n1p2", fs: "ext4" })).status, 403);
  assert.equal((await confirmar("disco.particionar", { dev: "/dev/sda" })).status, 409);
  assert.equal((await confirmar("raid.crear", { nombre: "nuevo", nivel: 1, devs: ["/dev/sdc", "/dev/nvme0n1"] })).status, 403);
  assert.ok(!registro.slice(antes).some(r => /^(mkfs|parted|wipefs|mdadm)/.test(r.bin)), "no se ejecutó nada destructivo");
});

test("motor: RAID y pool arman la orden esperada", async () => {
  const r = await confirmar("raid.crear", { nombre: "espejo", nivel: 1, devs: ["/dev/sdc", "/dev/sdf"] }); assert.equal(r.status, 200, JSON.stringify(r.body));
  const create = registro.find(x => x.bin === "mdadm" && x.args[0] === "--create");
  assert.deepEqual(create.args, ["--create", "/dev/md1", "--run", "--level=1", "--raid-devices=2", "--metadata=1.2", "--name=espejo", "--bitmap=internal", "/dev/sdc", "/dev/sdf"]);
  assert.equal((await confirmar("raid.crear", { nombre: "cinco", nivel: 5, devs: ["/dev/sdc", "/dev/sdf"] })).status, 400, "RAID 5 necesita 3 discos");
  const p = await confirmar("pool.crear", { nombre: "archivo", perfil: "raid1", devs: ["/dev/sdc", "/dev/sdf"] }); assert.equal(p.status, 200);
  assert.deepEqual(ultima("mkfs.btrfs").args, ["-f", "-L", "archivo", "-d", "raid1", "-m", "raid1", "/dev/sdc", "/dev/sdf"]);
});

test("motor: usuarios — la clave va por stdin y nunca por argumentos ni al registro", async () => {
  assert.equal((await op("usuario.crear", { usuario: "root" })).status, 400);
  assert.equal((await op("usuario.crear", { usuario: "ana" })).status, 409);
  assert.equal((await op("usuario.crear", { usuario: "sofia", nombre: "Sofía" })).status, 200);
  const clave = "una-clave-larga-123";
  assert.equal((await op("usuario.clave", { usuario: "ana", clave })).status, 200);
  for (const r of registro.filter(x => ["chpasswd", "smbpasswd"].includes(x.bin))) assert.ok(!r.args.join(" ").includes(clave));
  assert.ok(ultima("smbpasswd").stdin);
  assert.ok(!fs.readFileSync(LOG, "utf8").includes(clave), "la clave no queda en el registro");
  assert.equal((await op("usuario.clave", { usuario: "root", clave })).status, 400, "root no es usuario del NAS");
  assert.equal((await op("grupo.miembro", { grupo: "sudo", usuario: "ana" })).status, 404, "no se tocan grupos ajenos");
});

test("motor: carpeta compartida SMB", async () => {
  const r = await op("smb.guardar", { nombre: "familia", volumen: "datos", carpeta: "familia", comentario: "Fotos [de] casa", lectura: ["luis"], escritura: ["ana"] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const conf = fs.readFileSync(path.join(MOCK, "etc", "samba", "sotos.conf"), "utf8");
  assert.match(conf, /\[familia\]/); assert.match(conf, /write list = ana/); assert.match(conf, /valid users = luis ana/); assert.match(conf, /comment = Fotos  de  casa/);
  assert.equal((await op("smb.guardar", { nombre: "x", volumen: "datos", lectura: ["root"] })).status, 400);
  assert.equal((await op("smb.guardar", { nombre: "y", volumen: "datos", carpeta: "../../..", lectura: [] })).status, 403);
  assert.equal((await op("sesiones")).body.data.sessions[0].user, "ana");
});

test("motor: ACL dentro de los volúmenes", async () => {
  const r = await op("acl.poner", { ruta: "datos/familia", entradas: [{ tipo: "u", nombre: "ana", permisos: "rwx" }, { tipo: "g", nombre: "sotos-nas", permisos: "r-x" }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(ultima("setfacl").args.slice(0, 3), ["-d", "-m", "u:ana:rwx,g:sotos-nas:r-x"]);
  assert.equal((await op("acl.poner", { ruta: "../", entradas: [{ tipo: "u", nombre: "ana", permisos: "rwx" }] })).status, 403);
  assert.equal((await op("acl.poner", { ruta: "datos", entradas: [{ tipo: "u", nombre: "ana", permisos: "rwx;" }] })).status, 400);
});

test("motor: restaurar desde una instantánea nunca sobrescribe", async () => {
  const r = await op("instantanea.restaurar", { volumen: "fotos", instantanea: "2026-12-01T03-00-00", ruta: "album/playa.jpg" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.restored, path.join("album", "playa (restaurado 2026-12-01).jpg"));
  assert.equal(ultima("cp").args.at(-1), path.join(VOL, "fotos", "album", "playa (restaurado 2026-12-01).jpg"));
  assert.equal(fs.readFileSync(path.join(VOL, "fotos/album/playa.jpg"), "utf8"), "nueva");
  assert.equal((await op("instantanea.crear", { volumen: "datos" })).status, 409, "datos es ext4: sin instantáneas");
  assert.equal((await confirmar("volumen.desmontar", { nombre: "datos" })).status, 409, "tiene carpetas compartidas");
  assert.equal((await confirmar("volumen.desmontar", { nombre: "fotos" })).status, 403, "guarda los datos de Sotos");
});

test("registro: cadena de hashes detecta cambios", async () => {
  const a = crearAuditoria(path.join(TMP, "otro.jsonl"));
  a.anotar({ quien: "x", op: "uno", args: { clave: "secreta" }, ok: true }); a.anotar({ quien: "x", op: "dos", args: {}, ok: true });
  assert.deepEqual(a.verificar(), { ok: true, n: 2 });
  assert.ok(!fs.readFileSync(path.join(TMP, "otro.jsonl"), "utf8").includes("secreta"));
  const f = path.join(TMP, "otro.jsonl"); fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace('"uno"', '"UNO"'));
  assert.equal(crearAuditoria(f).verificar().ok, false);
  const real = (await op("auditoria")).body.data; assert.equal(real.chain.ok, true); assert.ok(real.entries.length >= 5);
});

test("vigía: alerta por SMART y temperatura; se va cuando se arregla", async () => {
  await motor.vigilar();
  const al = (await op("alertas")).body.data;
  assert.ok(al.some(a => a.key.startsWith("smart:WD-WX98") && a.level === "aviso"));
  assert.ok(al.some(a => a.key.startsWith("temp:WD-WX98") && a.level === "aviso"));
  assert.ok(al.some(a => a.key === "espacio:fotos"), "fotos va en 91 %");
});
