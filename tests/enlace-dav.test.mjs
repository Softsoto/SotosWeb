// Sotos — enlaces de solo lectura creados por WebDAV con una contraseña de aplicación
// © 2026 Sebastian Sotomontes
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path";
process.env.SOTOS_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-enlace-"));
process.env.SOTOS_BACKUP_HOUR = "off";
const { db, setSetting } = await import("../server/db.mjs");
const { handleDav, createAppPassword, revokeAppPassword } = await import("../server/dav.mjs");
const { handlePublicShare } = await import("../server/shares.mjs");

const uid = "aaaaaa01";
db.prepare("INSERT INTO users(id,email,name,pass,quota,created) VALUES(?,?,?,?,?,?)").run(uid, "ana@x.test", "Ana", "x", 1e9, Date.now());
const key = createAppPassword(uid, "SotoShot");
const srv = http.createServer(async (req, res) => {
  try { await (req.url.startsWith("/dav") ? handleDav(req, res) : handlePublicShare(req, res, req.url.split("?")[0].split("/").slice(3))); }
  catch (e) { res.writeHead(e.status || 500); res.end(e.message); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
after(() => { srv.closeAllConnections(); srv.close(); });
const base = `http://127.0.0.1:${srv.address().port}`;
const dav = (method, p, headers = {}, body) => fetch(`${base}/dav/${p}`, { method, body, headers: { authorization: "Basic " + Buffer.from(`ana@x.test:${key.password}`).toString("base64"), ...headers } });
const X = { "x-sotos": "1" };
const links = () => db.prepare("SELECT COUNT(*) n FROM shares").get().n;

test("crea un enlace que abre solo ese archivo, sin sesión", async () => {
  await dav("MKCOL", "SotoShot"); await dav("PUT", "SotoShot/a.png", {}, "uno"); await dav("PUT", "SotoShot/b.png", {}, "dos");
  const r = await dav("POST", "SotoShot/a.png", X); assert.equal(r.status, 201);
  const l = await r.json(); assert.match(l.token, /^[a-f0-9]{32}$/); assert.equal(l.url, null);
  const pub = await (await fetch(`${base}/api/s/${l.token}`)).json();
  assert.equal(pub.node.name, "a.png"); assert.equal(pub.perm, "view");
  assert.equal(await (await fetch(`${base}/api/s/${l.token}/blob/${pub.node.id}`)).text(), "uno");
  const b = await (await dav("POST", "SotoShot/b.png", X)).json(); const other = await (await fetch(`${base}/api/s/${b.token}`)).json();
  assert.equal((await fetch(`${base}/api/s/${l.token}/blob/${other.node.id}`)).status, 404);
});

test("usa la dirección pública configurada", async () => {
  setSetting("publicUrl", "https://nube.x.test/");
  const l = await (await dav("POST", "SotoShot/a.png", X)).json();
  assert.equal(l.url, `https://nube.x.test/#/s/${l.token}`);
});

test("rechaza lo que no debe crear enlaces", async () => {
  const n = links();
  assert.equal((await dav("POST", "SotoShot/a.png")).status, 403);          // sin cabecera anti-CSRF
  assert.equal((await dav("POST", "SotoShot", X)).status, 405);             // carpeta
  assert.equal((await dav("POST", "", X)).status, 405);                     // todo el Drive
  assert.equal((await dav("POST", "SotoShot/nada.png", X)).status, 404);
  assert.equal((await dav("POST", "SotoShot/a.png", { ...X, authorization: "Basic " + Buffer.from("ana@x.test:mala").toString("base64") })).status, 401);
  revokeAppPassword(uid, key.id);
  assert.equal((await dav("POST", "SotoShot/a.png", X)).status, 401);
  assert.equal(links(), n);
});