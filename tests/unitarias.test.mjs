// Sotos — pruebas unitarias (sin red ni servidor): node --test tests/
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto";
// nunca la base de datos real: los módulos que abren SQLite usan una carpeta temporal
process.env.SOTOS_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-pruebas-"));
import { ipBloqueada, buscarSeguro } from "../server/red.mjs";
import { encryptFile, decryptFile, encSize, parseKey, keyIdHex } from "../server/cifra-copias.mjs";
import { validateManifest } from "../sdk/manifest.mjs";

test("filtro de IP: bloquea direcciones internas y especiales", () => {
  for (const ip of ["127.0.0.1", "10.0.0.1", "192.168.1.1", "172.16.5.4", "169.254.169.254", "100.64.0.1", "0.0.0.0", "198.18.0.1", "224.0.0.1", "255.255.255.255",
    "::1", "::", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "::127.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::", "fd00::1", "fe80::1", "ff02::1", "2001:db8::1", "[::1]", "no-es-ip"])
    assert.equal(ipBloqueada(ip), true, ip);
});
test("filtro de IP: deja pasar direcciones públicas", () => {
  for (const ip of ["8.8.8.8", "1.1.1.1", "200.21.200.10", "2606:4700:4700::1111", "::ffff:808:808", "64:ff9b::808:808", "2002:808:808::1"]) assert.equal(ipBloqueada(ip), false, ip);
});
test("buscarSeguro: nombres internos e IP literales internas se rechazan sin consultar el DNS", async () => {
  for (const h of ["localhost", "algo.local", "sotos", "immich_server", "127.0.0.1", "[::ffff:7f00:1]"]) await assert.rejects(buscarSeguro(h), (e) => e.status === 403, h);
});

test("copias cifradas (SOTB): ida y vuelta, tamaño exacto, clave equivocada y manipulación", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sotb-")), key = crypto.randomBytes(32);
  for (const n of [0, 1, 1048575, 1048576, 1048577, 3 * 1048576 + 7]) {
    const a = path.join(dir, "a"), b = path.join(dir, "b"), c = path.join(dir, "c"); const data = crypto.randomBytes(n); fs.writeFileSync(a, data);
    encryptFile(key, a, b); assert.equal(fs.statSync(b).size, encSize(n), "tamaño " + n);
    assert.equal(fs.readFileSync(b).subarray(0, 4).toString(), "SOTB");
    decryptFile(key, b, c); assert.ok(fs.readFileSync(c).equals(data), "contenido " + n);
    assert.throws(() => decryptFile(crypto.randomBytes(32), b, c), /otra clave/);
    if (n > 40) { const x = fs.readFileSync(b); x[30] ^= 1; fs.writeFileSync(b, x); assert.throws(() => decryptFile(key, b, c), /dañada|modificada/); }
    if (n > 1048576) { const x = fs.readFileSync(b); fs.writeFileSync(b, x.subarray(0, x.length - 100)); assert.throws(() => decryptFile(key, b, c)); } // copia cortada
  }
  const hex = key.toString("hex"); assert.ok(parseKey(`Clave de copias de Sotos\r\n${hex}\r\nHuella: ${keyIdHex(key)}\r\n`).equals(key), "lee el archivo descargado");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("firma de las actualizaciones: solo la lista firmada con la clave de Sotos", async () => {
  const { verifiedSum } = await import("../server/updates.mjs");
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  const sums = "a".repeat(64) + "  sotos-9.9.9.tar.gz\n", sig = crypto.sign(null, Buffer.from(sums), privateKey).toString("base64");
  assert.equal(verifiedSum(sums, sig, "sotos-9.9.9.tar.gz", publicKey), "a".repeat(64));
  assert.throws(() => verifiedSum(sums, sig, "sotos-9.9.9.tar.gz"), /no es de Sotos/, "otra clave pública (la de Sotos)");
  assert.throws(() => verifiedSum(sums.replace("aaaa", "bbbb"), sig, "sotos-9.9.9.tar.gz", publicKey), /no es de Sotos/);
  assert.throws(() => verifiedSum(sums, "", "sotos-9.9.9.tar.gz", publicKey), /firma válida/);
  assert.throws(() => verifiedSum(sums, sig, "otro.tar.gz", publicKey), /lista firmada/);
  // instalaciones con git: la lista firmada trae el commit exacto de la etiqueta
  const conGit = sums + "c".repeat(40) + "  git:v9.9.9\n", sig2 = crypto.sign(null, Buffer.from(conGit), privateKey).toString("base64");
  assert.equal(verifiedSum(conGit, sig2, "git:v9.9.9", publicKey, 40), "c".repeat(40));
  assert.throws(() => verifiedSum(conGit, sig2, "git:v9.9.8", publicKey, 40), /lista firmada/);
});

test("cuota: reservas, cuarentena y limpieza tras un corte", async () => {
  const { db, BLOB_DIR } = await import("../server/db.mjs");
  const cuota = await import("../server/cuota.mjs");
  const uid = "usuarioprueba", dir = path.join(BLOB_DIR, uid); fs.mkdirSync(dir, { recursive: true });
  assert.equal(cuota.begin(uid, "blob000001", 1000, 600), true); assert.equal(cuota.begin(uid, "blob000001", 1000, 10), "busy", "dos subidas del mismo contenido");
  assert.equal(cuota.begin(uid, "blob000002", 1000, 500), false, "no cabe con la otra reserva");
  assert.equal(cuota.grow(uid, "blob000001", 1000, 500), false); assert.equal(cuota.grow(uid, "blob000001", 1000, 300), true);
  cuota.finish(uid, "blob000001", 700); assert.equal(cuota.usage(uid), 700);
  fs.writeFileSync(path.join(dir, "blob000001"), "x".repeat(700)); fs.writeFileSync(path.join(dir, "blob000003.part-1-abc"), "corte");
  db.prepare("UPDATE upload_reservations SET expires_at = 0").run();
  let o = cuota.sweep(() => false, { startup: true }); assert.equal(o.parts, 1, "temporal de una subida cortada"); assert.equal(o.quarantined, 1);
  assert.ok(!fs.existsSync(path.join(dir, "blob000001")) && fs.existsSync(path.join(dir, ".cuarentena", "blob000001")), "sin enlazar: a cuarentena");
  assert.equal(cuota.usage(uid), 700, "la cuarentena sigue contando");
  assert.equal(cuota.rescue(uid, "blob000001"), true, "si una operación lo usa, vuelve"); fs.renameSync(path.join(dir, "blob000001"), path.join(dir, ".cuarentena", "blob000001"));
  db.prepare("UPDATE upload_reservations SET expires_at = 0").run(); o = cuota.sweep(() => false);
  assert.equal(o.purged, 1); assert.equal(cuota.usage(uid), 0); assert.ok(!fs.existsSync(path.join(dir, ".cuarentena", "blob000001")));
});
test("secretos: sobre AES-GCM con propósito, clave equivocada y manipulación", async () => {
  const s = await import("../server/secretos.mjs");
  const k1 = crypto.randomBytes(32), k2 = crypto.randomBytes(32), env = s.seal("sotos:x:token:v1", "EAAG-secreto", k1);
  assert.ok(s.isSealed(env) && !env.includes("EAAG"));
  assert.equal(s.unseal("sotos:x:token:v1", env, k1), "EAAG-secreto");
  assert.notEqual(s.seal("sotos:x:token:v1", "EAAG-secreto", k1), env, "IV aleatorio");
  assert.throws(() => s.unseal("sotos:x:appSecret:v1", env, k1), "no se puede pegar en otro campo");
  assert.throws(() => s.unseal("sotos:x:token:v1", env, k2), "clave equivocada");
  const b = Buffer.from(env.slice(4), "base64"); b[b.length - 1] ^= 1; assert.throws(() => s.unseal("sotos:x:token:v1", "sv1:" + b.toString("base64"), k1), "manipulado");
});
test("bóveda: longitud SOTV exacta", async () => {
  const { sotvLength } = await import("../server/vault.mjs");
  assert.deepEqual([0, 1, 1048575, 1048576, 1048577].map(sotvLength), [32, 33, 1048607, 1048608, 1048625]);
});

test("manifiesto del SDK: permisos y sitios", () => {
  const base = { id: "mi-app", name: "Mi app", version: "1.0.0", entry: "index.html" };
  assert.deepEqual(validateManifest({ ...base, permissions: ["storage", "microphone"] }).permissions, ["storage", "microphone"]);
  assert.throws(() => validateManifest({ ...base, permissions: ["root"] }), /permiso desconocido/);
  assert.throws(() => validateManifest({ ...base, id: "files" }), /reservado/);
  assert.throws(() => validateManifest({ ...base, permissions: ["net"] }), /hosts|sitio/i);
  assert.deepEqual(validateManifest({ ...base, permissions: ["net"], hosts: ["api.ejemplo.com", "*.wikipedia.org"] }).hosts, ["api.ejemplo.com", "*.wikipedia.org"]);
});

test("motor de ajedrez: perft de posiciones estándar", () => {
  const src = fs.readFileSync(new URL("../web/public/apps/ajedrez/motor.js", import.meta.url), "utf8"); const m = { exports: {} }; new Function("module", "exports", src).call({}, m, m.exports); const C = m.exports;
  assert.equal(new C().perft(3), 8902);
  assert.equal(new C("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1").perft(2), 2039);
  assert.equal(new C("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1").perft(3), 2812);
  const mate = new C("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1"); assert.equal(mate.san(C.search(mate, { time: 800 }).move, "es"), "Td8#");
});
