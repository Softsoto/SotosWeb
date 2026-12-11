/* ============================================================
   Sotos — Archivos comprimidos: abre ZIP, RAR (v4 y v5), 7z, TAR, GZ, BZ2, XZ e imágenes de disco ISO, muestra lo que tienen,
   extrae todo o solo lo elegido (también con contraseña) y crea ZIP con archivos y carpetas de Sotos.
   Motores: unRAR oficial de RARLAB en WebAssembly (node-unrar-js) para RAR, libarchive (BSD) vía libarchive.js (MIT) para el resto,
   y JSZip (MIT) para crear. Todo ocurre en el navegador; rutas saneadas y límites contra «bombas».
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import * as vfs from "./vfs.js";
import { fmtSize, fmtDate } from "./vfs.js";
import { Ic, EmptyState, Modal, toast } from "./ui.jsx";
import { pickFiles } from "./filepicker.jsx";
import { rootOf } from "./decompress.js";
import unrarWasm from "node-unrar-js/esm/js/unrar.wasm?url";
const { useState, useEffect, useMemo, useRef } = React;

const MAX_FILES = 20000, MAX_BYTES = 2 * 1024 ** 3;
const clean = (p) => String(p || "").replace(/\\/g, "/").split("/").filter(s => s && s !== ".." && s !== ".").join("/");
const baseName = (name) => name.replace(/\.(tar\.(gz|bz2|xz)|tgz|tbz2?|txz|zip|tar|gz|7z|rar|bz2|xz|cbz|cbr|iso)$/i, "") || "Extraído";
const fmtOf = (name) => (String(name).match(/\.(tar\.(?:gz|bz2|xz)|tgz|tbz2?|txz|zip|tar|gz|7z|rar|bz2|xz|cbz|cbr|iso)$/i)?.[1] || "").toUpperCase();
let libP = null;
/* RAR: el descompresor oficial de RARLAB (unRAR, compilado a WebAssembly por node-unrar-js). Su licencia permite
   usarlo para descomprimir en cualquier programa, también comercial; solo prohíbe hacer un compresor RAR con él.
   Abre todos los RAR (v1.5 a v5), con contraseña y con los nombres cifrados. */
let wasmP = null;
async function rarReader(file, password) {
  const { createExtractorFromData } = await import("node-unrar-js");
  const wasmBinary = await (wasmP ||= fetch(unrarWasm).then(r => r.arrayBuffer())), data = await file.arrayBuffer();
  const make = () => createExtractorFromData({ data, password: password || undefined, wasmBinary: wasmBinary.slice(0) });
  let heads; try { heads = [...(await make()).getFileList().fileHeaders]; }
  catch (e) { throw Object.assign(new Error(e.reason === "ERAR_MISSING_PASSWORD" ? "contraseña" : e.reason === "ERAR_BAD_PASSWORD" ? "Contraseña incorrecta" : e.message), { reason: e.reason }); }
  if (!password && heads.some(h => h.flags.encrypted)) throw Object.assign(new Error("contraseña"), { reason: "ERAR_MISSING_PASSWORD" });
  let all = null; // un RAR sólido se descomprime de corrido: la primera extracción saca todo de una vez
  const getAll = async () => all ||= (async () => { const m = new Map(); for (const f of (await make()).extract().files) if (f.extraction) m.set(f.fileHeader.name, f.extraction); return m; })();
  return heads.filter(h => !h.flags.directory).map(h => ({ path: clean(h.name), size: h.unpSize, mtime: Date.parse(h.time) || 0,
    cf: { extract: async () => { const d = (await getAll()).get(h.name); if (!d) throw new Error("No se pudo extraer " + h.name); return new File([d], h.name.split(/[\\/]/).pop()); } } }));
}
const lib = () => libP ||= import("libarchive.js").then(m => { const A = m.Archive || m.default?.Archive || m.default; A.init({ workerUrl: import.meta.env.BASE_URL + "libarchive/worker-bundle.js" }); return A; });

export function ArchiveApp({ fileId }) {
  const [arc, setArc] = useState(null), [name, setName] = useState(""), [entries, setEntries] = useState(null);
  const [sel, setSel] = useState(new Set()), [q, setQ] = useState(""), [busy, setBusy] = useState(null), [pwAsk, setPwAsk] = useState(false), [pw, setPw] = useState("");
  const [hot, setHot] = useState(false), local = useRef(null), srcFolder = useRef(null), fileRef = useRef(null);
  useEffect(() => () => { arc?.close?.().catch?.(() => {}); }, [arc]);
  const setRar = (list) => { const out = list.filter(e => e.path && !/^__MACOSX(\/|$)/.test(e.path)).sort((a, b) => a.path.localeCompare(b.path, "es", { numeric: true })); if (out.length > MAX_FILES) throw new Error(`Tiene ${out.length} archivos; el máximo es ${MAX_FILES}`); setArc(null); setEntries(out); setSel(new Set()); };

  const list = async (r) => {
    const arr = await r.getFilesArray();
    const out = arr.map(x => ({ path: clean((x.path || "") + (x.file?.name || "")), size: x.file?.size || 0, mtime: ((t) => t && t < 1e11 ? t * 1000 : t)(x.file?.lastModified || 0), /* libarchive da segundos */ cf: x.file })).filter(e => e.path && !/^__MACOSX(\/|$)/.test(e.path))
      .sort((a, b) => a.path.localeCompare(b.path, "es", { numeric: true }));
    if (out.length > MAX_FILES) throw new Error(`Tiene ${out.length} archivos; el máximo es ${MAX_FILES}`);
    setEntries(out); setSel(new Set()); return out.length;
  };
  const open = async (blob, nm, folderId = null) => {
    setBusy({ msg: "Abriendo «" + nm + "»…" }); setEntries(null); setName(nm); srcFolder.current = folderId;
    try {
      const file = blob instanceof File ? blob : new File([blob], nm); fileRef.current = file;
      if (/\.(rar|cbr)$/i.test(nm)) { try { setRar(await rarReader(file)); } catch (e) { if (e.reason === "ERAR_MISSING_PASSWORD") { setPwAsk(true); setBusy(null); return; } throw e; } setBusy(null); return; }
      const A = await lib(); const r = await A.open(file); setArc(r);
      if (await r.hasEncryptedData().catch(() => null)) { setPwAsk(true); setBusy(null); return; }
      // con los nombres cifrados (RAR -hp, 7z -mhe) no se ve nada hasta tener la contraseña
      if (!(await list(r)) && file.size > 64) { setEntries(null); setPwAsk(true); }
    } catch (e) { toast("No se pudo abrir: " + (e.message || "formato no reconocido"), { error: true }); setName(""); }
    setBusy(null);
  };
  useEffect(() => { if (!fileId) return; const n = vfs.node(fileId); if (!n) return; vfs.read(fileId).then(b => open(b, n.name, vfs.pathOf(fileId).slice(-2, -1)[0]?.id || null)).catch(e => toast(e.message, { error: true })); }, [fileId]);

  const usePw = async () => { if (/\.(rar|cbr)$/i.test(name)) { try { setBusy({ msg: "Comprobando la contraseña…" }); setRar(await rarReader(fileRef.current, pw)); setPwAsk(false); setPw(""); } catch (e) { toast(e.message === "contraseña" ? "Contraseña incorrecta" : e.message, { error: true }); } setBusy(null); return; }
    try { setBusy({ msg: "Comprobando la contraseña…" }); const A = await lib(); arc?.close?.().catch?.(() => {}); const r = await A.open(fileRef.current); await r.usePassword(pw); setArc(r);
    if (!(await list(r))) throw new Error("vacío"); setPwAsk(false); setPw(""); } catch { toast("Contraseña incorrecta o archivo dañado", { error: true }); } setBusy(null); };
  const pickArchive = async () => { const r = await pickFiles({ title: "Abrir archivo comprimido", allowDevice: true }); const n = r?.[0]; if (!n) return; if (n instanceof File) open(n, n.name); else open(await vfs.read(n.id), n.name, vfs.pathOf(n.id).slice(-2, -1)[0]?.id || null); };

  /* extraer: a una carpeta nueva con el nombre del comprimido, dentro de la carpeta que elijas */
  const extract = async (which) => {
    const list = which || entries; if (!list?.length) return;
    const dest = await pickFiles({ mode: "folder", title: "Extraer en…" }); if (!dest) return;
    // todo dentro de una sola carpeta → se extrae esa carpeta (sin «Fotos/Fotos»); si no, una carpeta con el nombre del comprimido
    const { rootName, strip } = !which || which.length === entries.length ? rootOf(list.map(e => e.path), name) : { rootName: baseName(name), strip: 0 };
    const root = vfs.mkdir(dest.id, vfs.uniqueName(vfs.node(dest.id), rootName));
    const dirs = new Map([["", root]]);
    const dirFor = (p) => { if (dirs.has(p)) return dirs.get(p); const i = p.lastIndexOf("/"); const par = dirFor(i < 0 ? "" : p.slice(0, i)); const id = vfs.mkdir(par, p.slice(i + 1)); dirs.set(p, id); return id; };
    let bytes = 0, n = 0;
    try {
      for (const e of list) {
        setBusy({ msg: `Extrayendo ${e.path}`, i: ++n, of: list.length });
        const f = await e.cf.extract(); bytes += f.size; if (bytes > MAX_BYTES) throw new Error("El contenido descomprimido supera 2 GB");
        const p = e.path.slice(strip), i = p.lastIndexOf("/"); await vfs.create(dirFor(i < 0 ? "" : p.slice(0, i)), p.slice(i + 1), f);
      }
      toast(`${n} archivo(s) extraído(s) en «${vfs.node(root)?.name}»`, { icon: "unarchive" });
    } catch (e) { toast("Se detuvo: " + (e.message || "no se pudo extraer") + (n > 1 ? ` (se extrajeron ${n - 1})` : ""), { error: true }); }
    setBusy(null);
  };
  const saveOne = async (e) => { try { setBusy({ msg: "Extrayendo " + e.path }); const f = await e.cf.extract(); const dest = await pickFiles({ mode: "save", name: e.path.split("/").pop() }); if (dest) { await vfs.create(dest.folderId, dest.name, f); toast("Guardado: " + dest.name, { icon: "check" }); } } catch (err) { toast(err.message, { error: true }); } setBusy(null); };

  /* crear un ZIP con archivos y carpetas de Sotos */
  const createZip = async () => {
    const picked = await pickFiles({ title: "Archivos y carpetas para el ZIP", multiple: true, allowFolders: true }); if (!picked?.length) return;
    const JSZip = (await import("jszip")).default, zip = new JSZip(); let count = 0, size = 0;
    const add = async (n, pre) => {
      if (n instanceof File) { zip.file(pre + n.name, n); count++; size += n.size; return; }
      if (n.type === "folder") { const kids = vfs.node(n.id)?.children || []; if (!kids.length) zip.folder(pre + n.name); for (const c of kids) await add(c, pre + n.name + "/"); return; }
      setBusy({ msg: "Leyendo " + n.name }); zip.file(pre + n.name, await vfs.read(n.id), { date: new Date(n.mtime || Date.now()) }); count++; size += n.size || 0;
    };
    try {
      for (const n of picked) await add(n, "");
      const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } }, (m) => setBusy({ msg: `Comprimiendo ${Math.round(m.percent)} %` }));
      setBusy(null);
      const dest = await pickFiles({ mode: "save", name: (picked.length === 1 ? (picked[0].name || "Comprimido").replace(/\.[^.]+$/, "") : "Comprimido") + ".zip" }); if (!dest) return;
      await vfs.create(dest.folderId, dest.name.toLowerCase().endsWith(".zip") ? dest.name : dest.name + ".zip", blob);
      toast(`ZIP creado: ${count} archivo(s), de ${fmtSize(size)} a ${fmtSize(blob.size)}`, { icon: "folder_zip" });
    } catch (e) { toast("No se pudo crear el ZIP: " + e.message, { error: true }); }
    setBusy(null);
  };

  const shown = useMemo(() => { const ql = q.trim().toLowerCase(); return (entries || []).filter(e => !ql || e.path.toLowerCase().includes(ql)); }, [entries, q]);
  const total = (entries || []).reduce((s, e) => s + e.size, 0);
  const picked = shown.filter(e => sel.has(e.path));
  const toggle = (p) => setSel(s => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });
  const onDrop = (e) => { e.preventDefault(); setHot(false); const f = e.dataTransfer.files?.[0]; if (f) open(f, f.name); };

  return (
    <div className={"app" + (hot ? " hot" : "")} style={{ flexDirection: "column" }} onDragOver={e => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); setHot(true); } }} onDragLeave={() => setHot(false)} onDrop={onDrop}>
      <input ref={local} type="file" style={{ display: "none" }} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) open(f, f.name); }} />
      <div className="toolbar" style={{ display: "flex", gap: 8, alignItems: "center", padding: "8px 12px", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }}>
        <button className="tb-btn" onClick={pickArchive}><Ic name="folder_open" /> Abrir…</button>
        <button className="tb-btn" disabled={!entries?.length || !!busy} onClick={() => extract()}><Ic name="unarchive" /> Extraer todo</button>
        <button className="tb-btn" disabled={!picked.length || !!busy} onClick={() => extract(picked)}><Ic name="unarchive" /> Extraer {picked.length ? picked.length : ""} elegido(s)</button>
        <span style={{ flex: 1 }} />
        {entries && <input className="sc-input" placeholder="Buscar dentro…" value={q} onChange={e => setQ(e.target.value)} style={{ width: 200, margin: 0 }} />}
        <button className="tb-btn primary" disabled={!!busy} onClick={createZip}><Ic name="folder_zip" /> Crear ZIP</button>
      </div>
      {busy && <div className="faint" style={{ padding: "6px 12px", fontSize: 12.5, borderBottom: "1px solid var(--border)" }}><Ic name="hourglass_top" size={14} /> {busy.msg}{busy.of ? ` (${busy.i} de ${busy.of})` : ""}</div>}
      <div className="scroll" style={{ flex: 1, minHeight: 0 }}>
        {!entries && !busy && <EmptyState icon="folder_zip" text="Abre un ZIP, RAR, 7z, TAR o una imagen de disco ISO (o arrástralos aquí) para ver lo que tienen y extraerlo. Con «Crear ZIP» comprimes archivos y carpetas de Sotos." />}
        {entries && <>
          <div className="file-row" style={{ gridTemplateColumns: "28px 1fr 110px 140px", fontWeight: 600, fontSize: 12, position: "sticky", top: 0, background: "var(--surface)" }}>
            <input type="checkbox" checked={!!shown.length && shown.every(e => sel.has(e.path))} onChange={ev => setSel(ev.target.checked ? new Set(shown.map(e => e.path)) : new Set())} /><span>Nombre</span><span style={{ textAlign: "right" }}>Tamaño</span><span>Modificado</span></div>
          {shown.map(e => { const i = e.path.lastIndexOf("/"); return (
            <div key={e.path} className={"file-row" + (sel.has(e.path) ? " selected" : "")} style={{ gridTemplateColumns: "28px 1fr 110px 140px", cursor: "default" }} onDoubleClick={() => saveOne(e)} title="Doble clic para guardar solo este archivo">
              <input type="checkbox" checked={sel.has(e.path)} onChange={() => toggle(e.path)} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i >= 0 && <span className="faint">{e.path.slice(0, i + 1)}</span>}{e.path.slice(i + 1)}</span>
              <span style={{ textAlign: "right" }} className="faint">{fmtSize(e.size)}</span><span className="faint">{e.mtime ? fmtDate(e.mtime) : "—"}</span>
            </div>); })}
        </>}
      </div>
      {entries && <div className="faint" style={{ padding: "6px 12px", fontSize: 12, borderTop: "1px solid var(--border)" }}><Ic name="folder_zip" size={14} /> {name} · {fmtOf(name) || "archivo"} · {entries.length.toLocaleString("es")} archivo(s) · {fmtSize(total)} descomprimido</div>}
      {pwAsk && <Modal title="Archivo con contraseña" icon="lock" width={380} onClose={() => { setPwAsk(false); setName(""); }}
        actions={<><button className="tb-btn" onClick={() => { setPwAsk(false); setName(""); }}>Cancelar</button><button className="tb-btn primary" disabled={!pw} onClick={usePw}>Abrir</button></>}>
        <div className="lock-form"><div>«{name}» está protegido. Escribe su contraseña.</div><input type="password" autoFocus value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && pw) usePw(); }} /></div></Modal>}
    </div>
  );
}
