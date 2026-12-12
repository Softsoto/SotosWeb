// Sotos — prueba de integración: instala un Sotos limpio en una carpeta temporal y prueba seguridad y cuotas.
// No usa internet. Necesita el escritorio compilado (web/dist) para las pruebas de /apps/.
// © 2026 Sebastian Sotomontes
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import http from "node:http"; import crypto from "node:crypto"; import { DatabaseSync } from "node:sqlite";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const PORT = 18000 + Math.floor(Math.random() * 1500), B = `http://127.0.0.1:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-ci-"));
let proc, errores = "";
const start = async () => {
  proc = spawn(process.execPath, ["index.mjs"], { cwd: path.join(ROOT, "server"), env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1", NODE_ENV: "production", SOTOS_DATA: DATA, SOTOS_REGISTRATION: "", SOTOS_SUPERVISED: "1" }, stdio: ["ignore", "ignore", "pipe"] });
  proc.stderr.on("data", d => { errores += d; });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(B + "/api/health")).ok) return; } catch {} await new Promise(r => setTimeout(r, 200)); }
  throw new Error("el servidor no arrancó");
};
const stop = () => new Promise(r => { if (!proc || proc.exitCode !== null) return r(); proc.once("exit", r); proc.kill("SIGTERM"); });
const jar = () => { let c = ""; return { call: async (m, p, b, h = {}) => { const r = await fetch(B + "/api/" + p, { method: m, headers: { "x-sotos": "1", "content-type": "application/json", cookie: c, ...h }, body: b && JSON.stringify(b) }); const sc = r.headers.getSetCookie?.() || []; if (sc.length) c = sc.map(x => x.split(";")[0]).join("; "); return { s: r.status, j: await r.json().catch(() => null) }; }, get cookie() { return c; } }; };
/** subida sin Content-Length (transfer-encoding: chunked) */
const chunked = (cookie, id, bytes) => new Promise((ok, bad) => {
  const req = http.request(B + "/api/fs/blob/" + id, { method: "PUT", agent: false, headers: { "x-sotos": "1", cookie, "transfer-encoding": "chunked", "content-type": "application/octet-stream" } }, res => { res.resume(); res.on("end", () => ok(res.statusCode)); });
  req.on("error", e => /ECONNRESET|EPIPE/.test(e.code) ? ok(507) : bad(e)); // el servidor puede cortar en cuanto se pasa de la cuota
  let sent = 0; const piece = Buffer.alloc(64 * 1024, 7);
  const pump = () => { while (sent < bytes) { const n = Math.min(piece.length, bytes - sent); sent += n; if (!req.write(piece.subarray(0, n))) return req.once("drain", pump); } req.end(); };
  pump();
});
const admin = jar(), ana = jar(), bea = jar(), caro = jar(), ADMIN = { email: "admin@ci.test", pw: "Admin-ci-2026" };
const sotv = (size) => 16 + size + 16 * Math.max(1, Math.ceil(size / 1048576)); // longitud exacta de un archivo cifrado de la bóveda
const putBlob = (cookie, id, bytes) => fetch(B + "/api/fs/blob/" + id, { method: "PUT", headers: { "x-sotos": "1", cookie }, body: Buffer.alloc(bytes, 5) }).then(r => r.status, e => /ECONNRESET|EPIPE/.test(e.cause?.code || "") ? 507 : e.message);

before(async () => {
  await start();
  const code = (await (await fetch(B + "/api/install/status", { headers: { "x-forwarded-for": "8.8.8.8" } })).json());
  assert.equal(code.code, undefined, "con cabecera de proxy no se entrega el código");
  const cf = path.join(DATA, "codigo-instalacion.txt"); for (let i = 0; i < 40 && !fs.existsSync(cf); i++) await new Promise(r => setTimeout(r, 100));
  const txt = fs.readFileSync(cf, "utf8").match(/\d{3}-\d{3}/)[0];
  const sin = await fetch(B + "/api/install/check", { method: "POST", headers: { "x-sotos": "1" } }); assert.equal(sin.status, 403, "sin código no se instala");
  const r = await fetch(B + "/api/install/install", { method: "POST", headers: { "x-sotos": "1", "x-setup-code": txt, "content-type": "application/json" }, body: JSON.stringify({ adminName: "Admin CI", adminEmail: ADMIN.email, adminPassword: ADMIN.pw, siteName: "Sotos CI", registration: "closed" }) });
  assert.equal(r.status, 200); const body = await r.text(); assert.ok(!/"error"/.test(body), "instalación sin errores: " + body.slice(-300));
  // tras instalar, Sotos se reinicia para leer la configuración (supervisado: solo sale); lo levantamos de nuevo
  await new Promise(ok => { if (proc.exitCode !== null) return ok(); proc.once("exit", ok); setTimeout(ok, 5000); }); await stop(); await start();
  assert.equal((await admin.call("POST", "auth/login", { email: ADMIN.email, password: ADMIN.pw })).s, 200);
  assert.equal((await admin.call("POST", "admin/users", { email: "ana@ci.test", name: "Ana", password: "Ana-ci-2026x", quotaMb: 1 })).s, 201);
  assert.equal((await ana.call("POST", "auth/login", { email: "ana@ci.test", password: "Ana-ci-2026x" })).s, 200);
  for (const [j, e] of [[bea, "bea"], [caro, "caro"]]) {
    assert.equal((await admin.call("POST", "admin/users", { email: e + "@ci.test", name: e, password: e + "-ci-2026x", quotaMb: 1 })).s, 201);
    assert.equal((await j.call("POST", "auth/login", { email: e + "@ci.test", password: e + "-ci-2026x" })).s, 200);
  }
});
after(async () => { if (errores.trim()) console.error("--- errores del servidor ---\n" + errores.slice(-3000)); await stop(); try { fs.rmSync(DATA, { recursive: true, force: true }); } catch {} });

test("registro cerrado por defecto", async () => {
  const r = await jar().call("POST", "auth/register", { email: "x@ci.test", name: "X", password: "xxxxxxxx1" }); assert.equal(r.s, 403);
});
test("cuota: una subida sin Content-Length no se pasa", async () => {
  assert.equal(await chunked(ana.cookie, "grande01", 1.5 * 1048576), 507, "más que la cuota");
  assert.equal(await chunked(ana.cookie, "pequeno01", 200 * 1024), 200, "dentro de la cuota");
});
test("cuota: dos subidas en paralelo tampoco se pasan juntas", async () => {
  const [a, b] = await Promise.all([chunked(ana.cookie, "paralelo01", 600 * 1024), chunked(ana.cookie, "paralelo02", 600 * 1024)]);
  assert.ok(a === 507 || b === 507, `una de las dos debe rechazarse (${a}, ${b})`);
});
test("descargas: no llegan a la red interna", async () => {
  for (const u of [`http://[::ffff:127.0.0.1]:${PORT}/`, `http://[::ffff:7f00:1]:${PORT}/`, "http://169.254.169.254/latest/meta-data/", `http://localhost:${PORT}/`, "http://127.1/", "http://10.0.0.1/"]) {
    const r = await ana.call("POST", "descargas", { url: u }); assert.equal(r.s, 400, u);
  }
});
test("correo: no se conecta a servidores internos ni a puertos que no son de correo", async () => {
  let r = await ana.call("PUT", "mail/account", { email: "a@ci.test", imapHost: "127.0.0.1", imapPort: 993, smtpHost: "127.0.0.1", smtpPort: 465, password: "x" }); assert.equal(r.s, 400); assert.match(r.j.error, /internos/);
  r = await ana.call("PUT", "mail/account", { email: "a@ci.test", imapHost: "imap.ejemplo.com", imapPort: 22, smtpHost: "smtp.ejemplo.com", smtpPort: 465, password: "x" }); assert.equal(r.s, 400); assert.match(r.j.error, /puerto/);
});
test("sin Navegador: el proxy y el navegador virtual ya no existen", async () => {
  assert.equal((await ana.call("POST", "px/ticket")).s, 404);
  assert.equal((await ana.call("GET", "neko")).s, 404);
});
test("apps: sandbox y CSP sin salida propia a internet", async (t) => {
  if (!fs.existsSync(path.join(ROOT, "web", "dist", "apps", "panel", "index.html"))) return t.skip("falta web/dist (compila el escritorio)");
  for (const a of ["panel", "afinador", "pdfmeta", "clima"]) {
    const csp = (await fetch(B + `/apps/${a}/index.html`)).headers.get("content-security-policy") || "";
    assert.match(csp, /^sandbox allow-scripts/, a); assert.doesNotMatch(csp, /allow-same-origin/, a); assert.match(csp, /connect-src 'self' data: blob:;/, a);
  }
});
test("copia de seguridad: incluye Immich (configuración y fotos) aunque Docker no responda", async () => {
  const im = path.join(DATA, "servicios", "immich"); fs.mkdirSync(path.join(im, "fotos-immich", "library", "u1"), { recursive: true }); fs.mkdirSync(path.join(im, "fotos-immich", "thumbs"), { recursive: true });
  fs.writeFileSync(path.join(im, ".env"), "UPLOAD_LOCATION=./fotos-immich\nDB_USERNAME=postgres\nDB_PASSWORD=x\n"); fs.writeFileSync(path.join(im, "docker-compose.yml"), "services: {}\n");
  fs.writeFileSync(path.join(im, "fotos-immich", "library", "u1", "foto.jpg"), "JPEG"); fs.writeFileSync(path.join(im, "fotos-immich", "thumbs", "t.webp"), "x");
  const r = await admin.call("POST", "admin/backups"); assert.equal(r.s, 200); const dir = path.join(DATA, "copias", r.j.item.name);
  assert.ok(fs.existsSync(path.join(dir, "servicios", "immich", ".env")), "configuración de Immich en la copia");
  assert.ok(fs.existsSync(path.join(dir, "servicios", "immich", "fotos", "library", "u1", "foto.jpg")), "fotos de Immich en la copia");
  assert.ok(!fs.existsSync(path.join(dir, "servicios", "immich", "fotos", "thumbs")), "las miniaturas se regeneran: no van");
  const info = JSON.parse(fs.readFileSync(path.join(dir, "copia.json"), "utf8")); assert.ok(info.immich, "copia.json anota Immich");
  if (!info.immich.db) { assert.ok(info.immich.dbError, "sin Docker queda anotado por qué no hay volcado de la base"); assert.equal(info.parcial, true, "y la copia queda marcada como parcial");
    const lst = await admin.call("GET", "admin/backups"); const it = (lst.j.items || []).find(x => x.name === r.j.item.name); assert.equal(it?.partial, true, "el panel la ve como parcial"); }
  assert.ok(!fs.existsSync(path.join(dir, "clave-copias.key")), "la clave de copias nunca va en una copia");
});
test("bóveda de extremo a extremo: el servidor solo guarda bytes opacos y respeta la cuota", async () => {
  const salt = Buffer.alloc(16, 3).toString("base64"), ver = "ab".repeat(32);
  let r = await ana.call("POST", "vault/e2e/setup", { salt, verifier: ver }); assert.equal(r.s, 200); const tok = r.j.token;
  assert.equal((await ana.call("POST", "vault/e2e/unlock", { verifier: "cd".repeat(32) })).s, 403, "verificador equivocado");
  const st = await ana.call("GET", "vault"); assert.equal(st.j.version, 2); assert.equal(st.j.salt, salt); assert.equal(st.j.adminCanSee, false);
  const put = (bytes, lids = "[]") => fetch(B + `/api/vault/e2e/files?meta=${encodeURIComponent(Buffer.from("opaco").toString("base64"))}&lids=${encodeURIComponent(lids)}&size=${bytes}`, { method: "PUT", headers: { "x-sotos": "1", cookie: ana.cookie, "x-vault": tok }, body: Buffer.alloc(sotv(bytes), 9) });
  assert.equal((await put(1000)).status, 200, "un archivo pequeño entra");
  const big = await put(2 * 1048576).then(x => x.status, e => /ECONNRESET|EPIPE/.test(e.cause?.code || "") ? 507 : e.message); assert.equal(big, 507, "la bóveda también cuenta en la cuota (1 MB)");
  assert.equal((await put(10, "no-es-json")).status, 400, "huellas malformadas: 400, no 500");
  const l = await fetch(B + "/api/vault/e2e/files", { headers: { "x-sotos": "1", cookie: ana.cookie, "x-vault": tok } }).then(x => x.json());
  assert.equal(l.items.length, 1); assert.equal(l.items[0].meta, Buffer.from("opaco").toString("base64"), "el servidor solo devuelve lo cifrado que recibió");
  assert.equal((await admin.call("GET", "admin/users")).s, 200);
});
test("cuota con reservas (Q-01..Q-03): subir sin enlazar, copiar y mentir el tamaño no sirven para pasarse", async () => {
  // Q-02: lo subido y aún no enlazado al árbol cuenta
  assert.equal(await putBlob(bea.cookie, "reserva01", 400 * 1024), 200);
  assert.equal(await putBlob(bea.cookie, "reserva02", 400 * 1024), 200);
  assert.equal(await putBlob(bea.cookie, "reserva03", 400 * 1024), 507, "tres subidas sin operación no caben en 1 MiB");
  assert.equal(await chunked(bea.cookie, "reserva03", 400 * 1024), 507, "Q-01: tampoco sin Content-Length");
  // un reintento del mismo contenido no cuenta dos veces
  assert.equal(await putBlob(bea.cookie, "reserva02", 400 * 1024), 200, "reintento idempotente");
  assert.equal(await putBlob(bea.cookie, "reserva04", 100 * 1024), 200, "el reintento no duplicó la reserva");
  // al enlazarlo, el tamaño sale del disco aunque el navegador diga otra cosa
  const st0 = await bea.call("GET", "fs/state"), root = st0.j.state.root.id;
  let r = await bea.call("POST", "fs/ops", { ops: [{ t: "create", parent: root, node: { id: "reserva01", name: "a.bin", type: "file", size: 1, ctime: 1, mtime: 1 } }] }); assert.equal(r.s, 200);
  const st1 = await bea.call("GET", "fs/state"); assert.equal(st1.j.used, 400 * 1024, "el árbol cuenta los bytes reales, no el tamaño declarado");
  // copiar un archivo grande no se salta la cuota
  r = await bea.call("POST", "fs/ops", { ops: [{ t: "copy", dest: root, items: [{ node: { id: "copia00001", name: "b.bin", type: "file", size: 0, ctime: 1, mtime: 1 } }], blobs: [{ from: "reserva01", to: "copia00001" }] }] });
  assert.equal(r.s, 507, "copiar también pide espacio, aunque la copia diga medir 0");
  // reemplazar el árbol con tamaños 0 no borra el consumo
  const node = st1.j.state.root.children.find(n => n.id === "reserva01"); node.size = 0;
  r = await bea.call("POST", "fs/ops", { ops: [{ t: "replace", root: st1.j.state.root, trash: [] }] }); assert.equal(r.s, 200);
  assert.equal((await bea.call("GET", "fs/state")).j.used, 400 * 1024, "replace con tamaños falsos no cambia el consumo");
});
test("bóveda E2E (V-01..V-03): longitud cifrada exacta y reservas atómicas", async () => {
  const salt = Buffer.alloc(16, 4).toString("base64"); const tok = (await caro.call("POST", "vault/e2e/setup", { salt, verifier: "ef".repeat(32) })).j.token;
  const meta = encodeURIComponent(Buffer.from("x").toString("base64"));
  const put = (size, bodyLen) => fetch(B + `/api/vault/e2e/files?meta=${meta}&lids=%5B%5D&size=${size}`, { method: "PUT", headers: { "x-sotos": "1", cookie: caro.cookie, "x-vault": tok }, body: Buffer.alloc(bodyLen, 1) }).then(x => x.status, e => /ECONNRESET|EPIPE/.test(e.cause?.code || "") ? "corte" : e.message);
  assert.equal(await put(0, 500), 400, "size=0 con contenido");
  assert.equal(await put(100, sotv(100) + 1), 400, "size menor que el cifrado");
  assert.equal(await put(100, sotv(100) - 1), 400, "size mayor que el cifrado");
  assert.equal(await put(-5, 10), 400, "size negativo"); assert.equal(await put("1e3", sotv(1000)), 400, "size no entero");
  assert.equal(await put(0, 32), 200, "archivo vacío (una etiqueta)"); assert.equal(await put(0, 0), 200, "marca de carpeta");
  assert.equal(await put(1000, sotv(1000)), 200, "longitud exacta");
  const items = (await fetch(B + "/api/vault/e2e/files", { headers: { "x-sotos": "1", cookie: caro.cookie, "x-vault": tok } }).then(x => x.json())).items;
  assert.deepEqual(items.map(i => i.size).sort((a, b) => a - b), [0, 0, 1000], "se guarda el tamaño lógico validado");
  // V-02: dos subidas a la vez en el último espacio: solo una recibe la reserva
  const [a, b] = await Promise.all([put(600 * 1024, sotv(600 * 1024)), put(600 * 1024, sotv(600 * 1024))]);
  assert.deepEqual([a, b].sort(), [200, 507].sort(), `una sola cabe (${a}, ${b})`);
});
test("anuncios (intranet): solo el administrador publica; cada cuenta ve lo suyo; imágenes comprobadas", async () => {
  assert.equal((await ana.call("POST", "anuncios/admin", { kind: "banner", title: "x" })).s, 403, "una cuenta normal no publica");
  const anaId = (await admin.call("GET", "admin/users")).j.items.find(u => u.email === "ana@ci.test").id;
  const todos = await admin.call("POST", "anuncios/admin", { kind: "banner", level: "aviso", title: "Mantenimiento el viernes", body: "De 6 a 8 p. m.", link: "https://ejemplo.com/aviso", dismissible: true });
  assert.equal(todos.s, 201);
  const soloBea = await admin.call("POST", "anuncios/admin", { kind: "aviso", level: "info", title: "Solo para Bea", audience: [(await admin.call("GET", "admin/users")).j.items.find(u => u.email === "bea@ci.test").id], dismissible: false });
  const futuro = await admin.call("POST", "anuncios/admin", { kind: "banner", title: "Todavía no", starts: Date.now() + 3600_000 });
  const notif = await admin.call("POST", "anuncios/admin", { kind: "notificacion", title: "Nueva política de copias", body: "Lee el tablón" });
  assert.equal((await admin.call("POST", "anuncios/admin", { kind: "banner", title: "malo", link: "javascript:alert(1)" })).s, 400, "solo enlaces https");
  const vistos = (await ana.call("GET", "anuncios")).j.items.map(a => a.title);
  assert.ok(vistos.includes("Mantenimiento el viernes") && vistos.includes("Nueva política de copias"));
  assert.ok(!vistos.includes("Solo para Bea"), "un anuncio para otra cuenta no se ve"); assert.ok(!vistos.includes("Todavía no"), "lo programado no aparece antes de tiempo");
  assert.ok((await bea.call("GET", "anuncios")).j.items.some(a => a.title === "Solo para Bea"));
  const n = await ana.call("GET", "notifications"); assert.ok(JSON.stringify(n.j).includes("Nueva política de copias"), "la notificación llegó a la campana");
  // imagen: se comprueba el contenido, no la extensión
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
  const up = (id, body) => fetch(B + `/api/anuncios/admin/${id}/imagen`, { method: "PUT", headers: { "x-sotos": "1", cookie: admin.cookie }, body });
  assert.equal((await up(todos.j.item.id, png)).status, 200);
  assert.equal((await up(todos.j.item.id, Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"))).status, 415, "SVG/HTML rechazado");
  const img = await fetch(B + `/api/anuncios/${todos.j.item.id}/imagen`, { headers: { cookie: ana.cookie } });
  assert.equal(img.status, 200); assert.equal(img.headers.get("content-type"), "image/png"); assert.equal(img.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await fetch(B + `/api/anuncios/${soloBea.j.item.id}/imagen`, { headers: { cookie: ana.cookie } })).status, 404, "ni la imagen de un anuncio ajeno");
  // visto y cerrar
  assert.equal((await ana.call("POST", `anuncios/${todos.j.item.id}/cerrar`)).s, 200);
  assert.equal((await ana.call("GET", "anuncios")).j.items.find(a => a.id === todos.j.item.id).dismissed, true);
  assert.equal((await bea.call("POST", `anuncios/${soloBea.j.item.id}/cerrar`)).s, 400, "lo que no se puede cerrar no se cierra");
  const adm = (await admin.call("GET", "anuncios/admin")).j; assert.equal(adm.items.find(a => a.id === todos.j.item.id).seen, 1, "el administrador ve cuántos lo vieron");
  for (const a of [todos, soloBea, futuro, notif]) assert.equal((await admin.call("DELETE", "anuncios/admin/" + a.j.item.id)).s, 200);
  assert.equal((await ana.call("GET", "anuncios")).j.items.length, 0);
});
test("WhatsApp Business (API oficial): webhook firmado, acceso por cuenta y ventana de 24 h", async () => {
  const secretApp = "ab12".repeat(8), hook = B + "/api/wacloud/webhook";
  assert.equal((await ana.call("GET", "wacloud/config")).s, 403, "solo el administrador configura");
  assert.equal((await admin.call("PUT", "wacloud/config", { phoneId: "123456789012", token: "EAAG" + "x".repeat(40), appSecret: secretApp, verifyToken: "verifica-ci" })).s, 200);
  const cf = await admin.call("GET", "wacloud/config"); assert.ok(cf.j.configured); assert.ok(!JSON.stringify(cf.j).includes("x".repeat(20)) && !JSON.stringify(cf.j).includes(secretApp), "los secretos no vuelven al navegador");
  // verificación del webhook
  assert.equal(await (await fetch(hook + "?hub.mode=subscribe&hub.verify_token=verifica-ci&hub.challenge=reto42")).text(), "reto42");
  assert.equal((await fetch(hook + "?hub.mode=subscribe&hub.verify_token=otro&hub.challenge=x")).status, 403);
  // mensaje entrante: sin firma o con firma falsa no entra; con la firma de la app sí (y una sola vez aunque Meta reintente)
  const payload = JSON.stringify({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { contacts: [{ wa_id: "573001112233", profile: { name: "Cliente CI" } }],
    messages: [{ from: "573001112233", id: "wamid.CI1", timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: "Hola, ¿tienen envíos?" } }] } }] }] });
  const sig = "sha256=" + crypto.createHmac("sha256", secretApp).update(payload).digest("hex");
  const post = (h) => fetch(hook, { method: "POST", headers: { "content-type": "application/json", ...h }, body: payload });
  assert.equal((await post({})).status, 401, "sin firma");
  assert.equal((await post({ "x-hub-signature-256": "sha256=" + "0".repeat(64) })).status, 401, "firma falsa");
  assert.equal((await post({ "x-hub-signature-256": sig })).status, 200);
  assert.equal((await post({ "x-hub-signature-256": sig })).status, 200, "reintento de Meta");
  // acceso: Ana no atiende hasta que el administrador la elige
  assert.equal((await ana.call("GET", "wacloud/chats")).s, 403);
  const anaId = (await admin.call("GET", "admin/users")).j.items.find(u => u.email === "ana@ci.test").id;
  assert.equal((await admin.call("PUT", "wacloud/config", { users: [anaId] })).s, 200);
  const chats = await ana.call("GET", "wacloud/chats"); assert.equal(chats.s, 200); assert.equal(chats.j.chats.length, 1);
  assert.equal(chats.j.chats[0].name, "Cliente CI"); assert.equal(chats.j.chats[0].unread, 1, "el reintento no duplicó el mensaje"); assert.equal(chats.j.chats[0].open, true);
  const conv = await ana.call("GET", "wacloud/chats/573001112233"); assert.equal(conv.j.messages.length, 1); assert.equal(conv.j.messages[0].body, "Hola, ¿tienen envíos?");
  // fuera de las 24 h (número que nunca escribió) solo se permiten plantillas: se rechaza antes de llamar a Meta
  const out = await ana.call("POST", "wacloud/chats/573009998877/send", { text: "hola" }); assert.equal(out.s, 409); assert.match(out.j.error, /24 horas/);
  assert.equal((await ana.call("POST", "wacloud/chats/12ab/send", { text: "x" })).s, 400, "número no válido");
  assert.equal((await ana.call("GET", "wacloud/media/999")).s, 404, "solo adjuntos de mensajes guardados");
  // W-02: en la base de datos no queda ningún secreto en claro, y el GET los enmascara
  const sq = new DatabaseSync(path.join(DATA, "sotos.db")), row = () => sq.prepare("SELECT value FROM settings WHERE key = 'wacloud'").get()?.value || "";
  for (const s of ["x".repeat(20), secretApp, "verifica-ci"]) assert.ok(!row().includes(s), "secreto en claro en SQLite: " + s.slice(0, 6));
  const g = await admin.call("GET", "wacloud/config"); assert.ok(!JSON.stringify(g.j).includes("verifica-ci"), "el token de verificación no vuelve en cada GET");
  assert.equal((await admin.call("POST", "wacloud/config/verify-token")).j.verifyToken, "verifica-ci", "se muestra solo con la acción explícita");
  assert.equal((await ana.call("POST", "wacloud/config/verify-token")).s, 403);
  // W-01: una configuración antigua (secretos en claro) se migra sola, una vez y sin perder nada
  const legacy = { phoneId: "123456789012", token: "EAAG" + "y".repeat(40), appSecret: "cd56".repeat(8), verifyToken: "legado-ci", users: [anaId] };
  sq.prepare("UPDATE settings SET value = ? WHERE key = 'wacloud'").run(JSON.stringify(legacy));
  assert.equal(await (await fetch(hook + "?hub.mode=subscribe&hub.verify_token=legado-ci&hub.challenge=r2")).text(), "r2", "la configuración migrada sigue funcionando");
  for (const s of ["y".repeat(20), "cd56".repeat(8), "legado-ci"]) assert.ok(!row().includes(s), "migrada y cifrada: " + s.slice(0, 6));
  const once = row(); await admin.call("GET", "wacloud/config"); assert.equal(row(), once, "migrar dos veces no cambia nada");
  // un sobre manipulado: error claro y no se sobrescribe ni se borra lo guardado
  const bad = JSON.parse(once); bad.token = bad.token.slice(0, -6) + (bad.token.slice(-6, -5) === "A" ? "B" : "A") + bad.token.slice(-5);
  sq.prepare("UPDATE settings SET value = ? WHERE key = 'wacloud'").run(JSON.stringify(bad));
  const e = await admin.call("GET", "wacloud/config"); assert.ok(e.j.secretsError, "avisa que no se pueden descifrar"); assert.equal(e.j.configured, false);
  assert.equal(row(), JSON.stringify(bad), "nada se sobrescribió"); assert.equal((await fetch(hook, { method: "POST", body: payload, headers: { "x-hub-signature-256": sig } })).status, 401, "sin secretos válidos el webhook se cierra");
  sq.prepare("UPDATE settings SET value = ? WHERE key = 'wacloud'").run(once); sq.close();
});
test("límites de intentos: siguen después de reiniciar el servidor", async () => {
  const bad = jar(); let last;
  for (let i = 0; i < 9; i++) last = await bad.call("POST", "auth/login", { email: "ana@ci.test", password: "mala-" + i });
  assert.equal(last.s, 429, "bloqueado tras 8 intentos");
  await new Promise(r => setTimeout(r, 5600)); // se guardan cada 5 s
  await stop(); await start();
  const r = await bad.call("POST", "auth/login", { email: "ana@ci.test", password: "Ana-ci-2026x" }); assert.equal(r.s, 429, "el bloqueo sobrevivió al reinicio");
  // los secretos cifrados de WhatsApp se abren después de reiniciar
  assert.equal(await (await fetch(B + "/api/wacloud/webhook?hub.mode=subscribe&hub.verify_token=legado-ci&hub.challenge=r3")).text(), "r3", "secretos legibles tras reiniciar");
  assert.equal((await admin.call("PUT", "wacloud/config", { clear: true })).s, 200); assert.equal((await ana.call("GET", "wacloud/status")).j.configured, false);
  // Q-04: las reservas también sobreviven al reinicio (bea sigue sin espacio para otra subida grande)
  assert.equal(await putBlob(bea.cookie, "reserva05", 400 * 1024), 507, "reservas persistentes tras reiniciar");
});
test("apps nuevas: prueba de velocidad, contenedores y convertidor", async () => {
  const dani = jar();
  assert.equal((await admin.call("POST", "admin/users", { email: "dani@ci.test", name: "Dani", password: "Dani-ci-2026x", quotaMb: 5 })).s, 201);
  assert.equal((await dani.call("POST", "auth/login", { email: "dani@ci.test", password: "Dani-ci-2026x" })).s, 200);
  // Prueba de velocidad: con sesión, tamaño exacto y sin comprimir
  assert.equal((await fetch(B + "/api/velocidad/ping")).status, 401, "sin sesión no hay prueba");
  assert.equal((await dani.call("GET", "velocidad/ping")).s, 200);
  const baj = await fetch(B + "/api/velocidad/bajada?mb=1", { headers: { cookie: dani.cookie, "accept-encoding": "gzip, br" } });
  assert.equal(baj.status, 200); assert.equal(baj.headers.get("cache-control"), "no-store, no-transform");
  assert.equal((await baj.arrayBuffer()).byteLength, 1048576, "1 MiB exacto");
  const sub = await fetch(B + "/api/velocidad/subida", { method: "POST", headers: { "x-sotos": "1", cookie: dani.cookie }, body: Buffer.alloc(300 * 1024, 9) });
  assert.equal(sub.status, 200); assert.equal((await sub.json()).bytes, 300 * 1024);
  assert.equal((await fetch(B + "/api/velocidad/subida", { method: "POST", headers: { cookie: dani.cookie }, body: "x" })).status, 403, "anti-CSRF: sin X-Sotos no se acepta");
  // Contenedores: solo administradores; nunca contenedores ajenos (con o sin Docker en la máquina de pruebas)
  assert.equal((await dani.call("GET", "contenedores")).s, 403);
  const lista = await admin.call("GET", "contenedores"); assert.equal(lista.s, 200); assert.ok(Array.isArray(lista.j.items));
  for (const c of ["postgres", "sotos", "..%2Fsotos-docs", "immich_otro"]) assert.equal((await admin.call("POST", `contenedores/${c}/stop`)).s, 403, "ajeno: " + c);
  assert.equal((await admin.call("GET", "contenedores/postgres/registro")).s, 403);
  assert.equal((await dani.call("POST", "contenedores/sotos-docs/stop")).s, 403, "una cuenta normal tampoco maneja los de Sotos");
  // Convertidor
  const info = await dani.call("GET", "convertir"); assert.equal(info.s, 200); assert.equal(typeof info.j.ffmpeg, "boolean");
  const root = (await dani.call("GET", "fs/state")).j.state.root.id;
  const n = 8000, wav = Buffer.alloc(44 + n * 2); // medio segundo de silencio, 16 kHz mono
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
  assert.equal((await fetch(B + "/api/fs/blob/vozwav0001", { method: "PUT", headers: { "x-sotos": "1", cookie: dani.cookie }, body: wav })).status, 200);
  assert.equal((await dani.call("POST", "fs/ops", { ops: [{ t: "create", parent: root, node: { id: "vozwav0001", name: "voz.wav", type: "audio", size: wav.length, ctime: 1, mtime: 1 } }] })).s, 200);
  if (!info.j.ffmpeg) { assert.equal((await dani.call("POST", "convertir", { id: "vozwav0001", formato: "mp3" })).s, 501, "sin ffmpeg lo dice claro"); return; }
  assert.equal((await dani.call("POST", "convertir", { id: "vozwav0001", formato: "exe" })).s, 400, "formato inventado");
  assert.equal((await dani.call("POST", "convertir", { id: "vozwav0001", formato: "__proto__" })).s, 400);
  assert.equal((await dani.call("POST", "convertir", { id: "noexiste01", formato: "m4a" })).s, 404);
  assert.equal((await dani.call("POST", "convertir", { id: "vozwav0001", formato: "png" })).s, 415, "un audio no se convierte en imagen");
  assert.equal((await ana.call("POST", "convertir", { id: "vozwav0001", formato: "m4a" })).s, 404, "el archivo de otra cuenta no existe para ti");
  const fmt = info.j.formatos.mp3 ? "mp3" : "m4a";
  const r = await dani.call("POST", "convertir", { id: "vozwav0001", formato: fmt }); assert.equal(r.s, 200, JSON.stringify(r.j));
  let job; for (let i = 0; i < 100; i++) { job = (await dani.call("GET", "convertir")).j.trabajos.find(j => j.id === r.j.job.id); if (job.state !== "convirtiendo") break; await new Promise(ok => setTimeout(ok, 200)); }
  assert.equal(job.state, "listo", job.error || "");
  const st = (await dani.call("GET", "fs/state")).j.state.root.children;
  const out = st.find(c => c.id === job.result.id); assert.ok(out, "el archivo nuevo quedó en la misma carpeta");
  assert.equal(out.name, "voz." + fmt); assert.equal(out.type, "audio"); assert.ok(out.size > 0);
  assert.ok(st.some(c => c.id === "vozwav0001"), "el original sigue ahí");
  const dl = await fetch(B + "/api/fs/blob/" + out.id, { headers: { cookie: dani.cookie } }); assert.equal(dl.status, 200); assert.equal((await dl.arrayBuffer()).byteLength, out.size);
  assert.equal((await ana.call("DELETE", "convertir/" + job.id)).s, 404, "nadie más ve ni cancela tus conversiones");
});
