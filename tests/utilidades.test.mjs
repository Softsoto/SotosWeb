// Sotos — pruebas de las apps Autenticador, Contenedores, Convertidor, Prueba de velocidad y Grabadora (partes sin servidor)
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";

process.env.SOTOS_DATA ||= fs.mkdtempSync(path.join(os.tmpdir(), "sotos-util-")); // convertidor.mjs abre la base de datos al cargarse
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
await import(pathToFileURL(path.join(ROOT, "web/public/apps/autenticador/totp.js")).href);
const T = globalThis.SotosTotp;
const { checkDockerArgs, MANAGED } = await import("../server/docker-politica.mjs");
const { parsePs, parseStats } = await import("../server/contenedores.mjs");
const { nombreLibre, formatosDisponibles, FORMATOS } = await import("../server/convertidor.mjs");

/* ---------- Autenticador (TOTP) ---------- */
const b32 = (buf) => { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0, o = ""; for (const b of buf) { v = (v << 8) | b; bits += 8; while (bits >= 5) { o += A[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) o += A[(v << (5 - bits)) & 31]; return o; };
test("TOTP: vectores oficiales del RFC 6238 (SHA-1, SHA-256 y SHA-512, 8 cifras)", async () => {
  const k1 = b32(Buffer.from("12345678901234567890")), k256 = b32(Buffer.from("12345678901234567890123456789012")), k512 = b32(Buffer.from("1234567890123456789012345678901234567890123456789012345678901234"));
  const V = [[59, "94287082", "46119246", "90693936"], [1111111109, "07081804", "68084774", "25091201"], [1111111111, "14050471", "67062674", "99943326"],
    [1234567890, "89005924", "91819424", "93441116"], [2000000000, "69279037", "90698825", "38618901"], [20000000000, "65353130", "77737706", "47863826"]];
  for (const [t, s1, s256, s512] of V) {
    assert.equal((await T.code({ secret: k1, algorithm: "SHA1", digits: 8, period: 30 }, t * 1000)).code, s1, "SHA1 t=" + t);
    assert.equal((await T.code({ secret: k256, algorithm: "SHA256", digits: 8, period: 30 }, t * 1000)).code, s256, "SHA256 t=" + t);
    assert.equal((await T.code({ secret: k512, algorithm: "SHA512", digits: 8, period: 30 }, t * 1000)).code, s512, "SHA512 t=" + t);
  }
  const r = await T.code({ secret: k1 }, 59 * 1000); assert.equal(r.code, "287082", "6 cifras por defecto"); assert.equal(r.left, 1);
});
test("TOTP: lee enlaces otpauth:// y claves sueltas; rechaza lo que no maneja", () => {
  const a = T.parse("otpauth://totp/Banco%20Sur:ana@correo.co?secret=JBSWY3DPEHPK3PXP&issuer=Banco%20Sur&digits=6&period=30");
  assert.deepEqual(a, { issuer: "Banco Sur", label: "ana@correo.co", secret: "JBSWY3DPEHPK3PXP", algorithm: "SHA1", digits: 6, period: 30 });
  const b = T.parse("otpauth://totp/Correo:luis?secret=jbsw y3dp ehpk 3pxp&algorithm=SHA256&digits=8");
  assert.equal(b.issuer, "Correo"); assert.equal(b.secret, "JBSWY3DPEHPK3PXP"); assert.equal(b.algorithm, "SHA256"); assert.equal(b.digits, 8);
  assert.equal(T.parse(" jbsw-y3dp-ehpk-3pxp ").secret, "JBSWY3DPEHPK3PXP", "clave escrita a mano con espacios o guiones");
  assert.throws(() => T.parse("otpauth://hotp/X?secret=JBSWY3DPEHPK3PXP&counter=1"), /HOTP/);
  assert.throws(() => T.parse("otpauth-migration://offline?data=abc"), /Google Authenticator/);
  assert.throws(() => T.parse("hola1"), /caracteres|corta/);
  assert.throws(() => T.parse("JBSW"), /corta/);
  assert.throws(() => T.parse("otpauth://totp/X?secret=JBSWY3DPEHPK3PXP&digits=4"), /cifras/);
  assert.throws(() => T.parse("otpauth://totp/X?secret=JBSWY3DPEHPK3PXP&algorithm=MD5"), /Algoritmo/);
  // ida y vuelta por el enlace (para pasar una cuenta a otro teléfono)
  assert.deepEqual(T.parse(T.uri(b)), b);
});

/* ---------- Contenedores: política de Docker ---------- */
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-ctr-")), ok = (a) => checkDockerArgs(a, { dataDir: DATA }), no = (a) => assert.throws(() => ok(a), /no permitida/, a.join(" "));
test("Contenedores: ver todos sí; manejar solo los que instaló Sotos", () => {
  assert.ok(ok(["ps", "-a", "--no-trunc", "--format", "{{json .}}"]));
  assert.ok(ok(["stats", "--no-stream", "--no-trunc", "--format", "{{json .}}"]));
  for (const a of ["start", "stop", "restart"]) { assert.ok(ok([a, "sotos-docs"])); assert.ok(ok([a, "immich_server"])); assert.ok(ok([a, "mi-casa-jellyfin"])); }
  assert.ok(ok(["logs", "--tail", "300", "--timestamps", "--", "sotos-drawio"]));
  // ajenos, el propio Sotos y trucos con opciones
  for (const a of ["start", "stop", "restart"]) { no([a, "postgres"]); no([a, "sotos"]); no([a, "sotos-os"]); no([a, "immich_otro"]); no([a, "--all"]); no([a, "sotos-docs", "postgres"]); }
  no(["stop", "-t", "0", "sotos-docs"]); no(["kill", "sotos-docs"]); no(["pause", "sotos-docs"]); no(["exec", "sotos-docs", "sh"]);
  no(["logs", "--tail", "300", "--timestamps", "--", "postgres"]); no(["logs", "-f", "sotos-docs"]); no(["logs", "--tail", "99999", "--timestamps", "--", "sotos-docs"]); no(["logs", "--tail", "0", "--timestamps", "--", "sotos-docs"]);
  no(["ps", "-a", "--format", "{{.Names}}"]); no(["ps", "-a", "--no-trunc", "--format", "{{json .}}", "--filter", "x"]); no(["ps", "-q"]);
  no(["stats", "--format", "{{json .}}"]); no(["stats", "--no-stream", "--no-trunc", "--format", "{{json .}}", "postgres"]);
  assert.equal(MANAGED("x-docs"), true); assert.equal(MANAGED("../x-docs"), false); assert.equal(MANAGED(null), false); assert.equal(MANAGED("immich_postgres"), true);
});
test("Contenedores: lee la salida de docker ps y docker stats", () => {
  const out = [JSON.stringify({ ID: "abcdef1234567890", Names: "postgres", Image: "postgres:16", State: "running", Status: "Up 3 hours", Ports: "5432/tcp" }), "basura que no es json",
    JSON.stringify({ ID: "1111", Names: "sotos-docs", Image: "onlyoffice/documentserver:8", State: "exited", Status: "Exited (0) 2 days ago" }),
    JSON.stringify({ ID: "2222", Names: "immich_server", Image: "ghcr.io/immich-app/immich-server", Status: "Up 5 minutes" })].join("\n");
  const r = parsePs(out);
  assert.deepEqual(r.map(c => [c.name, c.state, c.managed]), [["immich_server", "running", true], ["sotos-docs", "exited", true], ["postgres", "running", false]], "primero los de Sotos");
  assert.equal(r[2].id, "abcdef123456");
  const s = parseStats(JSON.stringify({ Name: "immich_server", CPUPerc: "1.5%", MemUsage: "300MiB / 8GiB", MemPerc: "3.6%" }) + "\nnada");
  assert.deepEqual(s.immich_server, { cpu: "1.5%", mem: "300MiB / 8GiB", memPct: "3.6%" });
});

/* ---------- Convertidor ---------- */
test("Convertidor: nombre libre al lado del original y solo formatos que trae ffmpeg", () => {
  const folder = { children: [{ name: "Viaje.mp4" }, { name: "viaje (2).mp4" }, { name: "Nota" }] };
  assert.equal(nombreLibre(folder, "Viaje.mp4"), "Viaje (3).mp4", "sin reemplazar nada (ni distinto de mayúsculas)");
  assert.equal(nombreLibre(folder, "Viaje.mp3"), "Viaje.mp3");
  assert.equal(nombreLibre(folder, "Nota"), "Nota (2)");
  assert.deepEqual(Object.keys(formatosDisponibles(new Set(["aac", "libmp3lame", "png", "mjpeg"]))).sort(), ["jpg", "m4a", "mp3", "png"]);
  assert.deepEqual(formatosDisponibles(false), {}, "sin ffmpeg no se ofrece nada");
  for (const [k, f] of Object.entries(FORMATOS)) {
    assert.ok(!f.args.some(a => /^-(i|f|filter_complex|map)$/.test(a) || a.includes("/") || a.includes("\\")), k + ": sin entradas ni rutas extra");
    assert.ok(f.de.length && ["video", "audio", "img"].includes(f.tipo), k);
  }
});

/* ---------- Prueba de velocidad y Grabadora (cálculos de las pantallas) ---------- */
test("Prueba de velocidad y Grabadora: cálculos y formato de grabación", async () => {
  const U = await import(pathToFileURL(path.join(ROOT, "web/src/os/utilidades.js")).href);
  assert.equal(U.mbps(12_500_000, 1000), 100); assert.equal(U.mbps(1, 0), 0);
  assert.equal(U.fmtMbps(254.4), "254"); assert.equal(U.fmtMbps(12.34), "12.3"); assert.equal(U.fmtMbps(1.234), "1.23"); assert.equal(U.fmtMbps(null), "—");
  assert.equal(U.mediana([5, 1, 300, 2, 4]), 4); assert.equal(U.mediana([1, 2, 3, 4]), 2.5); assert.equal(U.mediana([]), null);
  assert.match(U.consejo({ ping: 10, bajada: 400, subida: 100 }), /^Subir 1 GB a tu nube tarda más o menos un minuto y bajarlo menos de un minuto\.$/);
  assert.match(U.consejo({ ping: 120, bajada: 5, subida: 1 }), /horas.*latencia es alta.*wifi/s);
  assert.deepEqual(U.formatoGrabacion(t => t === "audio/webm;codecs=opus"), { mime: "audio/webm;codecs=opus", ext: "weba" }, "Chrome/Edge: .weba (audio), no .webm (video)");
  assert.deepEqual(U.formatoGrabacion(t => t === "audio/mp4"), { mime: "audio/mp4", ext: "m4a" }, "Safari");
  assert.equal(U.formatoGrabacion(() => false), null);
  assert.equal(U.reloj(0), "0:00"); assert.equal(U.reloj(75.9), "1:15"); assert.equal(U.reloj(3725), "1:02:05");
  assert.equal(U.nombreArchivo("  Reunión: lunes/martes ", "weba"), "Reunión- lunes-martes.weba");
  assert.equal(U.nombreArchivo("..oculto", "m4a"), "oculto.m4a");
  assert.match(U.nombreArchivo("", "ogg"), /^Grabación \d{4}-\d\d-\d\d \d\d\.\d\d\.ogg$/);
  assert.match(fs.readFileSync(path.join(ROOT, "web/src/os/vfs.js"), "utf8"), /weba: "audio"/, "Sotos abre .weba como audio");
});
/* ---------- DNS dinámico ---------- */
test("DDNS: llama solo al servidor de cada proveedor, entiende sus respuestas y valida la configuración", async () => {
  const { updateProvider, dyndns2, cleanConfig, publicIp } = await import("../server/ddns.mjs");
  const calls = []; const fake = (reply) => async (url, opts = {}) => { calls.push({ url, auth: opts.headers?.authorization, method: opts.method || "GET", body: opts.body }); const r = typeof reply === "function" ? reply(url, opts) : reply; return { ok: true, status: 200, text: async () => r, json: async () => JSON.parse(r) }; };
  let r = await updateProvider({ provider: "duckdns", hosts: ["micasa", "otra.duckdns.org"], secret: "tok-123" }, "200.1.2.3", fake("OK"));
  assert.deepEqual(r, { ok: true, msg: "Actualizado" }); assert.equal(calls.at(-1).url, "https://www.duckdns.org/update?domains=micasa%2Cotra&token=tok-123&ip=200.1.2.3");
  assert.equal((await updateProvider({ provider: "duckdns", hosts: ["micasa"], secret: "x" }, "200.1.2.3", fake("KO"))).ok, false);
  r = await updateProvider({ provider: "noip", hosts: ["micasa.ddns.net"], user: "ana", secret: "clave" }, "200.1.2.3", fake("good 200.1.2.3"));
  assert.ok(r.ok); assert.ok(calls.at(-1).url.startsWith("https://dynupdate.no-ip.com/nic/update?hostname=micasa.ddns.net&myip=200.1.2.3")); assert.equal(calls.at(-1).auth, "Basic " + Buffer.from("ana:clave").toString("base64"));
  assert.ok((await updateProvider({ provider: "dynu", hosts: ["x.dynu.net"], user: "a", secret: "b" }, "1.1.1.1", fake("nochg 1.1.1.1"))).ok); assert.ok(calls.at(-1).url.startsWith("https://api.dynu.com/nic/update?"));
  assert.ok((await updateProvider({ provider: "freedns", hosts: [], secret: "AbC123==" }, "1.1.1.1", fake("Updated 1 host(s) micasa.mooo.com to 1.1.1.1"))).ok);
  assert.equal(calls.at(-1).url, "https://freedns.afraid.org/dynamic/update.php?AbC123%3D%3D&address=1.1.1.1");
  assert.deepEqual(dyndns2("badauth"), { ok: false, msg: "Usuario o contraseña incorrectos" }); assert.equal(dyndns2("nohost").ok, false); assert.match(dyndns2("raro").msg, /inesperada/);
  // Cloudflare: busca la zona y el registro; si ya tiene la IP no escribe nada
  const cf = (url, opts) => /\/zones\?name=/.test(url) ? '{"success":true,"result":[{"id":"z1"}]}' : /dns_records\?type=A/.test(url) ? '{"success":true,"result":[{"id":"r1","content":"9.9.9.9"}]}' : '{"success":true,"result":{}}';
  calls.length = 0; r = await updateProvider({ provider: "cloudflare", zone: "midominio.com", hosts: ["casa.midominio.com"], secret: "cf" }, "9.9.9.9", fake(cf));
  assert.equal(r.msg, "Sin cambios: ya tenía esa IP"); assert.ok(calls.every(c => c.method === "GET" && c.url.startsWith("https://api.cloudflare.com/client/v4/")));
  calls.length = 0; r = await updateProvider({ provider: "cloudflare", zone: "midominio.com", hosts: ["casa.midominio.com"], secret: "cf" }, "8.8.4.4", fake(cf));
  assert.equal(r.msg, "Actualizado"); assert.equal(calls.at(-1).method, "PATCH"); assert.equal(JSON.parse(calls.at(-1).body).content, "8.8.4.4");
  // IP pública: ignora respuestas que no son una IPv4
  assert.equal(await publicIp(async (u) => ({ ok: true, text: async () => u.includes("ipify") ? "<html>error</html>" : "181.50.1.2\n" })), "181.50.1.2");
  // validación
  const prev = { provider: "duckdns", hosts: [], user: "", zone: "", secret: "", enabled: false };
  assert.throws(() => cleanConfig({ provider: "http://evil" }, prev), /Proveedor/);
  assert.throws(() => cleanConfig({ provider: "duckdns", hosts: "mi casa;rm", secret: "t", enabled: true }, prev), /no es un nombre/);
  assert.throws(() => cleanConfig({ provider: "duckdns", hosts: "micasa.evil.com", secret: "t", enabled: true }, prev), /subdominio/);
  assert.throws(() => cleanConfig({ provider: "noip", hosts: "a.ddns.net", secret: "t", enabled: true }, prev), /usuario/);
  assert.throws(() => cleanConfig({ provider: "cloudflare", zone: "midominio.com", hosts: "casa.otro.com", secret: "t", enabled: true }, prev), /midominio\.com/);
  assert.throws(() => cleanConfig({ provider: "duckdns", hosts: "micasa", enabled: true }, prev), /Falta/);
  const ok = cleanConfig({ provider: "duckdns", hosts: "MiCasa, micasa ", secret: "tok", enabled: true }, prev);
  assert.deepEqual(ok.hosts, ["micasa"]); assert.match(ok.secret, /^sv1:/, "el token se guarda cifrado"); assert.ok(!ok.secret.includes("tok"));
  assert.equal(cleanConfig({ provider: "duckdns", hosts: "micasa", enabled: true }, ok).secret, ok.secret, "sin escribir el token se conserva el guardado");
  assert.equal(cleanConfig({ provider: "dynu", hosts: "x.dynu.net", user: "a", enabled: false }, ok).secret, "", "al cambiar de proveedor no se reutiliza el token de otro");
});
