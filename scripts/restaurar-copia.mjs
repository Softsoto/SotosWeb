// Sotos — trae de vuelta una copia guardada fuera del servidor (S3 compatible u otro disco / NAS) y la descifra.
// No necesita el servidor viejo: solo el destino de las copias y la CLAVE DE COPIAS (clave-copias.key).
//
//   S3:      node scripts/restaurar-copia.mjs --endpoint https://s3.us-west-004.backblazeb2.com --region us-west-004 \
//                 --bucket mi-bucket [--prefix sotos] --access-key KEY --clave-archivo clave-copias.key --destino ./datos-restaurados
//            (la clave secreta de S3 se pide escondida, o con la variable SOTOS_S3_SECRET)
//   carpeta: node scripts/restaurar-copia.mjs --carpeta E:\CopiasSotos --clave-archivo clave-copias.key --destino ./datos-restaurados
//   --copia 2026-11-20_03-00-00   una copia concreta (por defecto la más reciente)
//   --listar                      solo muestra las copias disponibles
//   La clave también puede ir en --clave <64 hex> o en la variable SOTOS_BACKUP_KEY.
//
// Luego: apunta SOTOS_DATA a la carpeta de destino y arranca Sotos. Copia también clave-copias.key a esa carpeta
// para que las copias siguientes usen la misma clave.
// © 2026 Sebastian Sotomontes
import fs from "node:fs"; import path from "node:path"; import { pipeline } from "node:stream/promises"; import { Readable } from "node:stream";
const { parseKey, decryptFile, keyIdHex } = await import(new URL("../server/cifra-copias.mjs", import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => { if (x.startsWith("--")) a.push([x.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]); return a; }, []));
const need = (k) => { if (!args[k] || args[k] === true) { console.error(`Falta --${k}`); process.exit(2); } return args[k]; };
async function askHidden(q) {
  if (process.env.SOTOS_S3_SECRET) return process.env.SOTOS_S3_SECRET;
  process.stdout.write(q); const stdin = process.stdin; stdin.setRawMode?.(true); stdin.resume(); let s = "";
  return new Promise(ok => stdin.on("data", function on(d) { for (const ch of d.toString("utf8")) { if (ch === "\r" || ch === "\n") { stdin.setRawMode?.(false); stdin.pause(); stdin.off("data", on); process.stdout.write("\n"); return ok(s); } if (ch === "\u0003") process.exit(1); if (ch === "\u007f" || ch === "\b") s = s.slice(0, -1); else s += ch; } }));
}
const keyText = args["clave-archivo"] && args["clave-archivo"] !== true ? fs.readFileSync(String(args["clave-archivo"]), "utf8") : args.clave && args.clave !== true ? String(args.clave) : process.env.SOTOS_BACKUP_KEY || "";
const key = keyText ? parseKey(keyText) : null;

/* origen: S3 o carpeta, con la misma interfaz (listar copias, bajar un archivo) */
let snaps, bajar, leerTexto, lista;
if (args.carpeta) {
  const base = path.resolve(String(args.carpeta));
  snaps = fs.readdirSync(base).filter(n => /^\d{4}-\d{2}-\d{2}_[\d-]+$/.test(n) && fs.existsSync(path.join(base, n, "copia.json"))).sort().reverse();
  const walk = (d, rel = "", out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = rel ? rel + "/" + e.name : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r, out); else out.push(r); } return out; };
  lista = (snap) => walk(path.join(base, snap));
  bajar = async (snap, rel, to) => fs.copyFileSync(path.join(base, snap, ...rel.split("/")), to);
  leerTexto = (snap, rel) => { try { return fs.readFileSync(path.join(base, snap, rel), "utf8"); } catch { return null; } };
} else {
  const { s3client } = await import(new URL("../server/s3.mjs", import.meta.url)); // sin base de datos: no toca nada del servidor
  const s3 = s3client({ endpoint: need("endpoint").replace(/\/+$/, ""), region: args.region || "auto", bucket: need("bucket"), accessKey: need("access-key"), secret: await askHidden("Clave secreta de S3: ") });
  const P = (args.prefix === undefined ? "sotos" : String(args.prefix)).replace(/^\/+|\/+$/g, ""), PP = P ? P + "/" : "";
  const keys = await s3.list(PP + "copias/");
  snaps = [...new Set([...keys.keys()].map(k => k.slice((PP + "copias/").length).split("/")[0]))].filter(n => keys.has(`${PP}copias/${n}/copia.json`) || keys.has(`${PP}copias/${n}/completa`)).sort().reverse();
  const opaque = new Map(); // nombres opacos (v1): ruta → objeto, sacado de la lista cifrada
  lista = async (snap) => {
    if (keys.has(`${PP}copias/${snap}/lista.cifrada`)) {
      if (!key) { console.error("Esta copia está cifrada: indica la clave de copias con --clave-archivo clave-copias.key (o --clave)."); process.exit(2); }
      const { readManifest } = await import(new URL("../server/offsite-lista.mjs", import.meta.url));
      const m = await readManifest(s3, `${PP}copias/${snap}/lista.cifrada`, key); for (const f of m.files) opaque.set(f.rel, PP + f.obj); return m.files.map(f => "v2:" + f.rel);
    }
    const own = [...keys.keys()].filter(k => k.startsWith(`${PP}copias/${snap}/`)).map(k => k.slice(`${PP}copias/${snap}/`.length)).filter(r => r !== "lista.json");
    const objs = JSON.parse(await s3.get(`${PP}copias/${snap}/lista.json`)).files.map(r => "objetos:" + r); return [...own, ...objs]; };
  bajar = async (snap, rel, to) => { const k = rel.startsWith("v2:") ? opaque.get(rel.slice(3)) : rel.startsWith("objetos:") ? PP + "objetos/" + rel.slice(8) : `${PP}copias/${snap}/${rel}`; const r = await s3.getStream(k); await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(to)); };
  leerTexto = async (snap, rel) => { try { return await s3.get(`${PP}copias/${snap}/${rel}`); } catch { return null; } };
}
if (!snaps.length) { console.error("No hay copias completas en ese destino."); process.exit(1); }
if (args.listar) { console.log("Copias disponibles (la más reciente primero):"); for (const s of snaps) console.log("  " + s); process.exit(0); }
const pick = args.copia && args.copia !== true ? String(args.copia) : snaps[0]; if (!snaps.includes(pick)) { console.error(`No existe la copia ${pick}. Usa --listar.`); process.exit(1); }
const marca = await leerTexto(pick, "cifrado.json"), cifrada = !!marca;
if (cifrada) { const info = JSON.parse(marca); if (!key) { console.error("Esta copia está cifrada: indica la clave de copias con --clave-archivo clave-copias.key (o --clave)."); process.exit(2); }
  if (info.clave && info.clave !== keyIdHex(key)) { console.error(`Esa no es la clave de esta copia (la copia usa la clave ${info.clave}).`); process.exit(2); } }
const dest = path.resolve(need("destino")); if (fs.existsSync(dest) && fs.readdirSync(dest).length) { console.error(`La carpeta ${dest} no está vacía: elige una vacía.`); process.exit(1); }
fs.mkdirSync(dest, { recursive: true });
console.log(`Restaurando la copia ${pick}${cifrada ? " (cifrada)" : ""} en ${dest}…`);
let n = 0; const tmp = path.join(dest, ".descifrando");
for (const rel0 of await lista(pick)) {
  const v2 = rel0.startsWith("v2:"), rel = rel0.startsWith("objetos:") ? rel0.slice(8) : v2 ? rel0.slice(3) : rel0; if (rel === "cifrado.json" || rel === "completa" || rel === "lista.cifrada") continue;
  const to = path.join(dest, ...rel.split("/")); if (!to.startsWith(dest + path.sep)) throw new Error("ruta no válida: " + rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (cifrada && (rel !== "copia.json" || v2)) { await bajar(pick, rel0, tmp); decryptFile(key, tmp, to); fs.rmSync(tmp, { force: true }); } // en v2 también copia.json va cifrado
  else await bajar(pick, rel0, to);
  if (++n % 100 === 0) console.log(`  ${n} archivos…`);
}
console.log(`Listo: ${n} archivos${cifrada ? " descifrados y verificados" : ""}. Arranca Sotos con SOTOS_DATA=${dest}`);
