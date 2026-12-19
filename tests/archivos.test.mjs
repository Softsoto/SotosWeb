// Sotos — árbol de archivos en filas (fs_nodes) y búsqueda de texto dentro de los documentos (FTS5)
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import zlib from "node:zlib";
process.env.SOTOS_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-arch-"));
process.env.SOTOS_BACKUP_HOUR = "off";
const { db } = await import("../server/db.mjs");
const { loadState, applyOps, forgetState, blobPath } = await import("../server/fs.mjs");
const { syncUser, searchText, extractText, toMatch, purgeUser } = await import("../server/busqueda.mjs");

const user = (id) => db.prepare("INSERT INTO users(id,email,name,pass,quota,created) VALUES(?,?,?,?,?,?)").run(id, id + "@x.test", id, "x", 1e10, Date.now());
const file = (id, name, size = 0) => ({ id, name, type: "file", size, ctime: 1, mtime: 1 });
const folder = (id, name, children = []) => ({ id, name, type: "folder", children, ctime: 1, mtime: 1 });
const put = (uid, id, data) => { const p = blobPath(uid, id); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); return Buffer.byteLength(data); };

// ZIP sencillo (sin comprimir y comprimido) para fabricar documentos de Office de prueba
function zip(files) {
  const locals = [], centrals = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), data = zlib.deflateRawSync(raw), n = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, n, data); centrals.push(ch, n); off += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, end]);
}
function pdf(text) {
  const stream = zlib.deflateSync(Buffer.from(`BT /F1 12 Tf 72 720 Td (${text}) Tj ET`, "latin1"));
  return Buffer.concat([Buffer.from(`%PDF-1.4\n4 0 obj << /Length ${stream.length} /Filter /FlateDecode >>\nstream\n`, "latin1"), stream, Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")]);
}

test("el árbol se guarda en filas y vuelve idéntico desde la base", () => {
  user("aaaaaa01");
  applyOps("aaaaaa01", [{ t: "create", parent: "root", node: folder("fold0001", "Proyectos", [file("file0001", "a.txt", 3), folder("fold0002", "Sub", [file("file0002", "b.md", 4)])]) }], "t");
  applyOps("aaaaaa01", [{ t: "create", parent: "desktop", node: file("file0003", "nota.txt", 5) }, { t: "trash", ids: ["fold0002"], at: 99 }], "t");
  const mem = structuredClone(loadState("aaaaaa01"));
  forgetState("aaaaaa01");
  const disk = loadState("aaaaaa01");
  assert.deepEqual(disk.state, mem.state);
  assert.equal(disk.version, 2);
  assert.equal(disk.state.trash[0].from, "fold0001");
  assert.equal(db.prepare("SELECT json FROM fs_state WHERE user_id = ?").get("aaaaaa01").json, "");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM fs_nodes WHERE user_id = ?").get("aaaaaa01").n, 7); // raíz, escritorio, 3 + 2 en la papelera
});

test("un cambio solo escribe las filas que cambiaron", () => {
  const before = new Map(db.prepare("SELECT area, id, data FROM fs_nodes WHERE user_id = ?").all("aaaaaa01").map(r => [r.area + r.id, r.data]));
  applyOps("aaaaaa01", [{ t: "rename", id: "file0001", name: "renombrado.txt", mtime: 5 }], "t");
  const after = db.prepare("SELECT area, id, data FROM fs_nodes WHERE user_id = ?").all("aaaaaa01");
  const changed = after.filter(r => before.get(r.area + r.id) !== r.data).map(r => r.id);
  assert.deepEqual(changed, ["file0001"]);
  applyOps("aaaaaa01", [{ t: "destroy", ids: ["fold0002"] }], "t");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM fs_nodes WHERE user_id = ? AND area = 1").get("aaaaaa01").n, 0);
});

test("una cuenta del formato antiguo (un solo JSON) se pasa a filas sin perder nada", () => {
  user("aaaaaa02");
  const legacy = { root: folder("root", "Sotos Drive", [folder("desktop", "Escritorio", [file("file0009", "viejo.txt", 2)]), folder("fold0009", "Fotos", [])]), trash: [{ node: file("file0010", "borrado.txt", 1), from: "root", at: 7 }] };
  db.prepare("INSERT INTO fs_state(user_id,version,json,used) VALUES(?,?,?,?)").run("aaaaaa02", 41, JSON.stringify(legacy), 3);
  const st = loadState("aaaaaa02");
  assert.equal(st.version, 41); assert.deepEqual(st.state, legacy);
  assert.equal(db.prepare("SELECT json FROM fs_state WHERE user_id = ?").get("aaaaaa02").json, "");
  forgetState("aaaaaa02");
  assert.deepEqual(loadState("aaaaaa02").state, legacy);
});

test("extrae texto de Word, Excel, PowerPoint, OpenDocument, PDF y HTML", () => {
  const docx = zip({ "word/document.xml": '<w:document><w:body><w:p><w:r><w:t>Contrato de arriendo</w:t></w:r></w:p><w:p><w:r><w:t>Cláusula &amp; firma</w:t></w:r></w:p></w:body></w:document>' });
  assert.match(extractText("x.docx", docx), /Contrato de arriendo[\s\S]*Cláusula & firma/);
  const xlsx = zip({ "xl/sharedStrings.xml": "<sst><si><t>Presupuesto anual</t></si></sst>", "xl/worksheets/sheet1.xml": '<sheetData><row><c t="s"><v>0</v></c><c><v>1500</v></c><c t="inlineStr"><is><t>Bogotá</t></is></c></row></sheetData>' });
  const xt = extractText("x.xlsx", xlsx); assert.match(xt, /Presupuesto anual/); assert.match(xt, /Bogotá/);
  assert.match(extractText("x.pptx", zip({ "ppt/slides/slide1.xml": "<p:sld><a:p><a:r><a:t>Plan de ventas</a:t></a:r></a:p></p:sld>" })), /Plan de ventas/);
  assert.match(extractText("x.odt", zip({ "content.xml": "<office:text><text:p>Acta de reunión</text:p></office:text>" })), /Acta de reunión/);
  assert.match(extractText("x.pdf", pdf("Factura numero 123")), /Factura numero 123/);
  assert.doesNotMatch(extractText("x.html", Buffer.from("<script>secreto()</script><p>Hola</p>")), /secreto/);
  assert.equal(extractText("x.docx", Buffer.from("no es un zip")), "");
});

test("la búsqueda encuentra texto dentro de los archivos, sin tildes y por prefijo", async () => {
  user("aaaaaa03");
  const s1 = put("aaaaaa03", "file0101", "Lista de compras: café, panela y arepas");
  const s2 = put("aaaaaa03", "file0102", zip({ "word/document.xml": "<w:p><w:t>Informe de la asamblea de copropietarios</w:t></w:p>" }));
  const s3 = put("aaaaaa03", "file0103", "secreto en la papelera");
  applyOps("aaaaaa03", [{ t: "create", parent: "desktop", node: file("file0101", "compras.txt", s1) }, { t: "create", parent: "root", node: folder("fold0101", "Trabajo", [file("file0102", "informe.docx", s2), file("file0103", "x.txt", s3)]) }], "t");
  applyOps("aaaaaa03", [{ t: "trash", ids: ["file0103"], at: 1 }], "t");
  await syncUser("aaaaaa03");
  const r = searchText("aaaaaa03", "cafe");
  assert.equal(r[0].id, "file0101"); assert.match(r[0].snippet, /\[\[café\]\]/);
  const r2 = searchText("aaaaaa03", "copropiet");
  assert.equal(r2[0].name, "informe.docx"); assert.equal(r2[0].path, "Trabajo");
  assert.equal(searchText("aaaaaa03", "secreto").length, 0); // lo de la papelera no sale
  assert.equal(searchText("aaaaaa01", "cafe").length, 0); // ni lo de otra cuenta
  assert.equal(searchText("aaaaaa03", "compras")[0].id, "file0101"); // también por nombre
});

test("el índice sigue los cambios: contenido nuevo, renombrar y borrar", async () => {
  const s = put("aaaaaa03", "file0101", "ahora dice tamal");
  applyOps("aaaaaa03", [{ t: "write", id: "file0101", size: s, mtime: 50 }], "t");
  await syncUser("aaaaaa03");
  assert.equal(searchText("aaaaaa03", "arepas").length, 0);
  assert.equal(searchText("aaaaaa03", "tamal")[0].id, "file0101");
  applyOps("aaaaaa03", [{ t: "trash", ids: ["file0101"], at: 2 }], "t");
  await syncUser("aaaaaa03");
  assert.equal(searchText("aaaaaa03", "tamal").length, 0);
  purgeUser("aaaaaa03");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM fs_text_meta WHERE user_id = ?").get("aaaaaa03").n, 0);
});

test("la consulta no deja colar sintaxis de FTS5", () => {
  assert.equal(toMatch('a" OR user_id:*'), '"a"* "OR"* "user_id"*');
  assert.equal(toMatch("  "), "");
  assert.doesNotThrow(() => searchText("aaaaaa01", 'NEAR( "x" ) AND -- ;'));
});
