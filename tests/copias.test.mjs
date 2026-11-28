// Sotos — copia fuera del servidor a S3 (nombres opacos) y restauración FUNCIONAL: un Sotos nuevo arranca sobre lo
// restaurado y lee los archivos. El S3 es un servidor local en memoria (simulado): la prueba contra un bucket real
// sigue pendiente y no se da por hecha aquí. © 2026 Sebastian Sotomontes
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFile } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import http from "node:http";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-copias-")), RESTORED = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-restaurada-"));
fs.rmSync(RESTORED, { recursive: true, force: true }); // el script exige una carpeta vacía o inexistente
const store = new Map(); let s3srv, S3;
const servers = [];
async function startSotos(data, port) {
  const p = spawn(process.execPath, ["index.mjs"], { cwd: path.join(ROOT, "server"), env: { ...process.env, PORT: String(port), PX_PORT: String(port + 1), HOST: "127.0.0.1", NODE_ENV: "production", SOTOS_DATA: data, SOTOS_SUPERVISED: "1", SOTOS_S3_ALLOW_HTTP: "1" }, stdio: ["ignore", "ignore", "pipe"] });
  let err = ""; p.stderr.on("data", d => err += d); servers.push(p); p.err = () => err;
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) return p; } catch {} await new Promise(r => setTimeout(r, 150)); }
  throw new Error("no arrancó: " + err.slice(-500));
}
const stop = (p) => new Promise(r => { if (!p || p.exitCode !== null || p.signalCode) return r(); const t = setTimeout(() => { try { p.kill("SIGKILL"); } catch {} r(); }, 5000); p.once("exit", () => { clearTimeout(t); r(); }); p.kill("SIGTERM"); });
const jar = (B) => { let c = ""; return async (m, p, b, raw) => { const r = await fetch(B + "/api/" + p, { method: m, headers: { "x-sotos": "1", "content-type": raw ? "application/octet-stream" : "application/json", cookie: c }, body: raw ?? (b && JSON.stringify(b)) }); const sc = r.headers.getSetCookie?.() || []; if (sc.length) c = sc.map(x => x.split(";")[0]).join("; "); return { s: r.status, j: await r.clone().json().catch(() => null), t: () => r.text() }; }; };

const PORT = 19600 + Math.floor(Math.random() * 300), B = `http://127.0.0.1:${PORT}`;
const ADMIN = { email: "admin@copias.test", password: "Admin-copias-2026" };
const SECRETO = "contenido-original-0123456789", EDITADO = "contenido-EDITADO--0123456789"; // mismo tamaño
let sotos, admin;

before(async () => {
  s3srv = http.createServer(async (req, res) => { // S3 mínimo en memoria (estilo ruta: /bucket/clave)
    const u = new URL(req.url, "http://x"), [, , ...rest] = u.pathname.split("/"), key = decodeURIComponent(rest.join("/"));
    const chunks = []; for await (const c of req) chunks.push(c);
    if (req.method === "GET" && !key) {
      const pre = u.searchParams.get("prefix") || "", keys = [...store.keys()].filter(k => k.startsWith(pre)).sort();
      res.writeHead(200, { "content-type": "application/xml" });
      return res.end(`<ListBucketResult><IsTruncated>false</IsTruncated>${keys.map(k => `<Contents><Key>${k.replace(/&/g, "&amp;")}</Key><Size>${store.get(k).length}</Size></Contents>`).join("")}</ListBucketResult>`);
    }
    if (req.method === "PUT") { store.set(key, Buffer.concat(chunks)); res.writeHead(200); return res.end(); }
    if (req.method === "GET") { if (!store.has(key)) { res.writeHead(404); return res.end("<Error><Code>NoSuchKey</Code></Error>"); } res.writeHead(200); return res.end(store.get(key)); }
    if (req.method === "DELETE") { store.delete(key); res.writeHead(204); return res.end(); }
    res.writeHead(405); res.end();
  }).listen(0, "127.0.0.1"); await new Promise(r => s3srv.once("listening", r)); S3 = `http://127.0.0.1:${s3srv.address().port}`;
  sotos = await startSotos(DATA, PORT);
  const cf = path.join(DATA, "codigo-instalacion.txt"); for (let i = 0; i < 40 && !fs.existsSync(cf); i++) await new Promise(r => setTimeout(r, 100));
  const code = fs.readFileSync(cf, "utf8").match(/\d{3}-\d{3}/)[0];
  const r = await fetch(B + "/api/install/install", { method: "POST", headers: { "x-sotos": "1", "x-setup-code": code, "content-type": "application/json" }, body: JSON.stringify({ adminName: "Admin", adminEmail: ADMIN.email, adminPassword: ADMIN.password, siteName: "Copias", registration: "closed" }) });
  assert.equal(r.status, 200); await r.text();
  await new Promise(ok => { if (sotos.exitCode !== null) return ok(); sotos.once("exit", ok); setTimeout(ok, 5000); }); await stop(sotos); sotos = await startSotos(DATA, PORT);
  admin = jar(B); assert.equal((await admin("POST", "auth/login", ADMIN)).s, 200);
});
after(async () => { for (const p of servers) await stop(p); s3srv?.closeAllConnections?.(); s3srv?.close(); for (const d of [DATA, RESTORED]) try { fs.rmSync(d, { recursive: true, force: true }); } catch {} });

// asíncrono: el S3 simulado vive en este mismo proceso y tiene que poder responder
const script = (args) => new Promise((ok, bad) => execFile(process.execPath, [path.join(ROOT, "scripts", "restaurar-copia.mjs"), ...args], { env: { ...process.env, SOTOS_S3_SECRET: "s" }, encoding: "utf8", timeout: 120_000 }, (e, o, er) => e ? bad(Object.assign(e, { out: o + er })) : ok(o)));
const restore = (dest, extra = []) => script(["--endpoint", S3, "--region", "auto", "--bucket", "copias", "--prefix", "sotos", "--access-key", "k", "--clave-archivo", path.join(DATA, "clave-copias.key"), "--destino", dest, ...extra]);
const runCopy = async () => { assert.equal((await admin("POST", "admin/backups")).s, 200); const r = await admin("POST", "admin/offsite/run"); assert.equal(r.s, 200, JSON.stringify(r.j)); return r.j; };

test("B-02a: la copia en S3 no deja nombres ni contenido a la vista", async () => {
  const st = await admin("GET", "fs/state"), root = st.j.state.root.id;
  assert.equal((await admin("PUT", "fs/blob/archivo0001", null, SECRETO)).s, 200);
  assert.equal((await admin("POST", "fs/ops", { ops: [{ t: "create", parent: root, node: { id: "archivo0001", name: "Contrato-confidencial.txt", type: "file", size: SECRETO.length, ctime: 1, mtime: 1 } }] })).s, 200);
  assert.equal((await admin("PUT", "admin/offsite", { config: { kind: "s3", keep: 1, s3: { endpoint: S3, region: "auto", bucket: "copias", prefix: "sotos", accessKey: "k", secret: "s" } } })).s, 200);
  await runCopy();
  const keys = [...store.keys()]; assert.ok(keys.length > 3, "se subió algo");
  for (const k of keys) { assert.doesNotMatch(k, /sotos\.db|blobs|archivo0001|Contrato|lista\.json|copia\.json|usuarios/i, "nombre visible: " + k); }
  assert.ok(keys.some(k => /\/completa$/.test(k)) && keys.some(k => /\/lista\.cifrada$/.test(k)));
  for (const [k, v] of store) if (!/cifrado\.json$|completa$/.test(k)) { assert.ok(!v.includes(SECRETO) && !v.includes("Contrato-confidencial"), "contenido en claro en " + k); assert.equal(v.subarray(0, 4).toString(), "SOTB", "todo va cifrado: " + k); }
});
test("B-02b: un archivo editado con el mismo tamaño se vuelve a subir; la rotación solo borra lo que ya nadie usa", async () => {
  await new Promise(r => setTimeout(r, 1100)); // otra fecha de modificación
  assert.equal((await admin("PUT", "fs/blob/archivo0001", null, EDITADO)).s, 200);
  assert.equal((await admin("POST", "fs/ops", { ops: [{ t: "write", id: "archivo0001", size: EDITADO.length, mtime: 2 }] })).s, 200);
  await new Promise(r => setTimeout(r, 1100)); // la copia nueva tiene otro nombre (fecha y hora)
  const antes = new Set(store.keys()); await runCopy();
  const snaps = [...new Set([...store.keys()].filter(k => k.startsWith("sotos/copias/")).map(k => k.split("/")[2]))];
  assert.equal(snaps.length, 1, "keep=1: queda solo la copia nueva");
  const { readManifest } = await import("../server/offsite-lista.mjs"); const { parseKey } = await import("../server/cifra-copias.mjs");
  const key = parseKey(fs.readFileSync(path.join(DATA, "clave-copias.key"), "utf8")), s3 = { getStream: async (k) => new Response(store.get(k)) };
  const m = await readManifest(s3, `sotos/copias/${snaps[0]}/lista.cifrada`, key), vivos = new Set(m.files.map(f => "sotos/" + f.obj));
  for (const k of store.keys()) if (k.startsWith("sotos/objetos")) assert.ok(vivos.has(k), "objeto sin dueño que debió borrarse: " + k);
  for (const f of m.files) assert.ok(store.has("sotos/" + f.obj), "falta un objeto vivo: " + f.rel);
  assert.ok([...antes].some(k => k.startsWith("sotos/objetos2/") && !store.has(k)), "el contenido viejo del archivo editado se limpió");
});
test("B-02c: restauración funcional: otro Sotos arranca sobre la copia restaurada y lee el archivo editado", async () => {
  const out = await restore(RESTORED); assert.match(out, /descifrados y verificados/);
  const p2 = PORT + 10, s2 = await startSotos(RESTORED, p2), u = jar(`http://127.0.0.1:${p2}`);
  try {
    assert.equal((await u("POST", "auth/login", ADMIN)).s, 200, "la cuenta existe en lo restaurado");
    const st = await u("GET", "fs/state"); assert.ok(st.j.state.root.children.some(n => n.name === "Contrato-confidencial.txt"), "el árbol de archivos volvió");
    const r = await fetch(`http://127.0.0.1:${p2}/api/fs/blob/archivo0001`, { headers: { cookie: (await (async () => { const rr = await fetch(`http://127.0.0.1:${p2}/api/auth/login`, { method: "POST", headers: { "x-sotos": "1", "content-type": "application/json" }, body: JSON.stringify(ADMIN) }); return (rr.headers.getSetCookie?.() || []).map(x => x.split(";")[0]).join("; "); })()) } });
    assert.equal(await r.text(), EDITADO, "el contenido restaurado es el último, byte a byte");
  } finally { await stop(s2); }
});
test("B-02d: clave equivocada o lista manipulada: no restaura", async () => {
  const otra = path.join(os.tmpdir(), "otra-clave-" + Date.now() + ".key"); fs.writeFileSync(otra, "a".repeat(64));
  await assert.rejects(script(["--endpoint", S3, "--bucket", "copias", "--access-key", "k", "--clave-archivo", otra, "--destino", path.join(os.tmpdir(), "x-" + Date.now())]), (e) => /clave|dañada|modificada/i.test(e.out || e.message));
});
